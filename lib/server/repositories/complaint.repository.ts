import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  complaintAttachments,
  complaints,
  complaintUpdates,
  notificationLogs,
  users,
  type ComplaintAttachmentRow,
  type ComplaintRow,
  type ComplaintUpdateRow,
} from '@/db/schema';
import { generateReferenceCode } from '@/lib/domain/formatters';
import { canUserAccessComplaint } from '@/lib/domain/rbac';
import { isUniqueViolation } from '@/lib/server/errors';
import { getSignedBlobUrl } from '@/lib/server/storage/vercel-blob';
import type { VerifyComplaintFormValues } from '@/lib/domain/schemas';
import type {
  Complaint,
  ComplaintAttachment,
  ComplaintStatus,
  ComplaintUpdate,
  NotificationLogEntry,
  UserProfile,
} from '@/lib/domain/types';
import type {
  AssignComplaintInput,
  CreateComplaintInput,
  UpdateComplaintStatusInput,
} from '@/lib/ports/contracts';

export class RepositoryHttpError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'RepositoryHttpError';
    this.status = status;
  }
}

function mapAttachmentRow(row: ComplaintAttachmentRow): ComplaintAttachment {
  return {
    id: row.id,
    name: row.name,
    mimeType: row.mimeType as ComplaintAttachment['mimeType'],
    sizeKb: row.sizeKb,
    width: row.width ?? undefined,
    height: row.height ?? undefined,
    dataUrl: row.dataUrl ?? undefined,
    url: row.url ?? undefined,
    pathname: row.pathname ?? undefined,
  };
}

async function withResolvedAttachmentUrls(
  attachments: ComplaintAttachment[]
): Promise<ComplaintAttachment[]> {
  return Promise.all(
    attachments.map(async (att) => {
      if (!att.pathname) return att;
      const signedUrl = await getSignedBlobUrl(att.pathname);
      return { ...att, url: signedUrl ?? undefined };
    })
  );
}

function mapComplaintRow(
  row: ComplaintRow,
  attachments?: ComplaintAttachment[]
): Complaint {
  return {
    id: row.id,
    referenceCode: row.referenceCode,
    userId: row.userId,
    userName: row.userName,
    userEmail: row.userEmail,
    userStudentId: row.userStudentId ?? undefined,
    title: row.title,
    description: row.description,
    category: row.category,
    location: row.location,
    priority: row.priority,
    status: row.status,
    assignedStaffUid: row.assignedStaffUid ?? undefined,
    assignedStaffName: row.assignedStaffName ?? undefined,
    reopenedCount: row.reopenedCount,
    resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : undefined,
    attachments: attachments && attachments.length > 0 ? attachments : undefined,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapUpdateRow(row: ComplaintUpdateRow): ComplaintUpdate {
  return {
    id: row.id,
    complaintId: row.complaintId,
    status: row.status,
    comment: row.comment,
    isInternal: row.isInternal,
    updatedByUid: row.updatedByUid,
    updatedByName: row.updatedByName,
    updatedByRole: row.updatedByRole,
    createdAt: row.createdAt.toISOString(),
  };
}

function canActorReadComplaint(row: ComplaintRow, actor: UserProfile): boolean {
  return canUserAccessComplaint(row, actor);
}

export async function listComplaintsForActor(
  actor: UserProfile
): Promise<Complaint[]> {
  const db = getDb();

  const whereClause =
    actor.role === 'admin'
      ? undefined
      : actor.role === 'staff'
        ? eq(complaints.assignedStaffUid, actor.uid)
        : eq(complaints.userId, actor.uid);

  const rows = await db
    .select()
    .from(complaints)
    .where(whereClause)
    .orderBy(desc(complaints.createdAt))
    .limit(200);

  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const attRows = await db
    .select()
    .from(complaintAttachments)
    .where(inArray(complaintAttachments.complaintId, ids));

  const attMap = new Map<string, ComplaintAttachment[]>();
  for (const att of attRows) {
    const list = attMap.get(att.complaintId) ?? [];
    list.push(mapAttachmentRow(att));
    attMap.set(att.complaintId, list);
  }

  const resolvedEntries = await Promise.all(
    [...attMap.entries()].map(
      async ([complaintId, list]) =>
        [complaintId, await withResolvedAttachmentUrls(list)] as const
    )
  );
  const resolvedMap = new Map(resolvedEntries);

  return rows.map((row) => mapComplaintRow(row, resolvedMap.get(row.id)));
}

export function validateComplaintAttachment(
  att: ComplaintAttachment
): ComplaintAttachment {
  const dataUrl = att.dataUrl;
  if (!dataUrl) {
    throw new RepositoryHttpError('Evidence image data is missing.', 400);
  }
  const prefix = `data:${att.mimeType};base64,`;
  if (!dataUrl.startsWith(prefix)) {
    throw new RepositoryHttpError(
      'Evidence image data does not match its declared type.',
      400
    );
  }
  const b64 = dataUrl.slice(prefix.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64) || b64.length % 4 !== 0) {
    throw new RepositoryHttpError('Evidence image data is invalid.', 400);
  }
  const buf = Buffer.from(b64, 'base64');
  const magicOk =
    att.mimeType === 'image/jpeg'
      ? buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
      : att.mimeType === 'image/png'
        ? buf.length >= 8 &&
          buf[0] === 0x89 &&
          buf[1] === 0x50 &&
          buf[2] === 0x4e &&
          buf[3] === 0x47
        : buf.length >= 12 &&
          buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
          buf.subarray(8, 12).toString('ascii') === 'WEBP';
  if (!magicOk) {
    throw new RepositoryHttpError(
      'Evidence image data does not match its declared type.',
      400
    );
  }
  return { ...att, sizeKb: Math.max(1, Math.ceil(buf.length / 1024)) };
}

export async function createComplaintForStudent(
  input: CreateComplaintInput,
  actor: UserProfile
): Promise<Complaint> {
  if (actor.role !== 'student') {
    throw new RepositoryHttpError(
      'Only student accounts can submit new campus complaints.',
      403
    );
  }

  const db = getDb();
  const maxAttempts = 3;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const complaintId = `cmp-${crypto.randomUUID()}`;
    const referenceCode = generateReferenceCode(new Date());
    const now = new Date();

    try {
      const created = await db.transaction(async (tx) => {
        const [inserted] = await tx
          .insert(complaints)
          .values({
            id: complaintId,
            referenceCode,
            userId: actor.uid,
            userName: actor.name,
            userEmail: actor.email.toLowerCase(),
            userStudentId: actor.studentId ?? null,
            title: input.title,
            description: input.description,
            category: input.category,
            location: input.location,
            priority: input.priority,
            status: 'Pending',
            reopenedCount: 0,
            createdAt: now,
            updatedAt: now,
          })
          .returning();

        const savedAttachments: ComplaintAttachment[] = [];
        if (input.attachments && input.attachments.length > 0) {
          const attValues = input.attachments.map((rawAtt) => {
            const att = validateComplaintAttachment(rawAtt);
            return {
              id: att.id || `att-${crypto.randomUUID()}`,
              complaintId,
              name: att.name,
              mimeType: att.mimeType,
              sizeKb: att.sizeKb,
              width: att.width ?? null,
              height: att.height ?? null,
              dataUrl: att.url ? null : (att.dataUrl ?? null),
              url: att.url ?? null,
              pathname: att.pathname ?? null,
              createdAt: now,
            };
          });
          const insertedAtts = await tx
            .insert(complaintAttachments)
            .values(attValues)
            .returning();
          for (const row of insertedAtts) {
            savedAttachments.push(mapAttachmentRow(row));
          }
        }

        await tx.insert(complaintUpdates).values({
          id: `upd-${crypto.randomUUID()}`,
          complaintId,
          status: 'Pending',
          comment: `Complaint submitted by ${actor.name} and queued for campus triage.`,
          isInternal: false,
          updatedByUid: actor.uid,
          updatedByName: actor.name,
          updatedByRole: 'student',
          createdAt: now,
        });

        return mapComplaintRow(inserted, savedAttachments);
      });

      if (!created.attachments || created.attachments.length === 0) {
        return created;
      }
      return {
        ...created,
        attachments: await withResolvedAttachmentUrls(created.attachments),
      };
    } catch (err) {
      if (isUniqueViolation(err) && attempt < maxAttempts - 1) {
        continue;
      }
      throw err;
    }
  }

  throw new RepositoryHttpError(
    'Unable to generate unique complaint reference code. Please retry.',
    500
  );
}

export async function listComplaintUpdatesForActor(
  complaintId: string,
  actor: UserProfile
): Promise<ComplaintUpdate[]> {
  const db = getDb();
  const [parent] = await db
    .select()
    .from(complaints)
    .where(eq(complaints.id, complaintId))
    .limit(1);

  if (!parent) {
    throw new RepositoryHttpError('Complaint record not found.', 404);
  }
  if (!canActorReadComplaint(parent, actor)) {
    throw new RepositoryHttpError(
      'You do not have permission to view this complaint timeline.',
      403
    );
  }

  const whereCondition =
    actor.role === 'student'
      ? and(
          eq(complaintUpdates.complaintId, complaintId),
          eq(complaintUpdates.isInternal, false)
        )
      : eq(complaintUpdates.complaintId, complaintId);

  const rows = await db
    .select()
    .from(complaintUpdates)
    .where(whereCondition)
    .orderBy(asc(complaintUpdates.createdAt));

  return rows.map(mapUpdateRow);
}

export interface StatusMutationResult {
  complaint: Complaint;
  updateEntry: ComplaintUpdate;
  previousStatus: ComplaintStatus;
  previousStaffUid?: string;
}

export async function updateComplaintStatusForActor(
  input: UpdateComplaintStatusInput,
  actor: UserProfile
): Promise<StatusMutationResult> {
  if (actor.role === 'student') {
    throw new RepositoryHttpError(
      'Students cannot directly modify ticket status. Use the verification controls when prompted.',
      403
    );
  }

  const db = getDb();
  const isInternal = Boolean(input.isInternal);

  // Guardrail: Marking Awaiting Verification or Resolved must be visible to the student
  if (
    isInternal &&
    (input.status === 'Awaiting Verification' || input.status === 'Resolved')
  ) {
    throw new RepositoryHttpError(
      'Resolution notes must be visible to the student so they can verify the repair.',
      400
    );
  }

  return db.transaction(async (tx) => {
    const [target] = await tx
      .select()
      .from(complaints)
      .where(eq(complaints.id, input.complaintId))
      .limit(1);

    if (!target) {
      throw new RepositoryHttpError('Complaint record not found.', 404);
    }

    if (actor.role === 'staff') {
      if (target.assignedStaffUid !== actor.uid) {
        throw new RepositoryHttpError(
          'You can only update complaints assigned directly to you.',
          403
        );
      }
      if (target.status === 'Resolved') {
        throw new RepositoryHttpError(
          'Resolved tickets are locked. Contact a Campus Administrator to reopen.',
          403
        );
      }
      if (input.status === 'Resolved') {
        throw new RepositoryHttpError(
          'Staff must mark tickets as "Awaiting Verification" so the student can confirm the fix.',
          400
        );
      }
    }

    let nextStaffUid = target.assignedStaffUid;
    let nextStaffName = target.assignedStaffName;

    if (actor.role === 'admin' && input.assignedStaffUid !== undefined) {
      const normalizedUid = input.assignedStaffUid?.trim() || null;
      if (normalizedUid) {
        const [staffUser] = await tx
          .select()
          .from(users)
          .where(
            and(
              eq(users.uid, normalizedUid),
              eq(users.role, 'staff'),
              eq(users.isActive, true)
            )
          )
          .limit(1);
        if (!staffUser) {
          throw new RepositoryHttpError(
            'Selected technician is not an active staff member.',
            400
          );
        }
        nextStaffUid = staffUser.uid;
        nextStaffName = staffUser.name;
      } else {
        nextStaffUid = null;
        nextStaffName = null;
      }
    }

    const now = new Date();
    const nextStatus = input.status;
    const nextResolvedAt =
      nextStatus === 'Resolved'
        ? target.resolvedAt ?? now
        : nextStatus === 'Reopened' || nextStatus === 'In Progress'
          ? null
          : target.resolvedAt;

    const [updated] = await tx
      .update(complaints)
      .set({
        status: nextStatus,
        priority:
          actor.role === 'admin' && input.priority
            ? input.priority
            : target.priority,
        assignedStaffUid: nextStaffUid,
        assignedStaffName: nextStaffName,
        resolvedAt: nextResolvedAt,
        updatedAt: now,
      })
      .where(
        and(eq(complaints.id, target.id), eq(complaints.status, target.status))
      )
      .returning();

    if (!updated) {
      throw new RepositoryHttpError(
        'This ticket changed while you were editing. Refresh and try again.',
        409
      );
    }

    const [insertedUpdate] = await tx
      .insert(complaintUpdates)
      .values({
        id: `upd-${crypto.randomUUID()}`,
        complaintId: target.id,
        status: nextStatus,
        comment: input.comment.trim(),
        isInternal,
        updatedByUid: actor.uid,
        updatedByName: actor.name,
        updatedByRole: actor.role,
        createdAt: now,
      })
      .returning();

    return {
      complaint: mapComplaintRow(updated),
      updateEntry: mapUpdateRow(insertedUpdate),
      previousStatus: target.status,
      previousStaffUid: target.assignedStaffUid ?? undefined,
    };
  });
}

export async function assignStaffForAdmin(
  input: AssignComplaintInput & { isInternal?: boolean },
  actor: UserProfile
): Promise<StatusMutationResult> {
  if (actor.role !== 'admin') {
    throw new RepositoryHttpError(
      'Only Campus Administrators can assign maintenance staff.',
      403
    );
  }

  const db = getDb();
  return db.transaction(async (tx) => {
    const [target] = await tx
      .select()
      .from(complaints)
      .where(eq(complaints.id, input.complaintId))
      .limit(1);

    if (!target) {
      throw new RepositoryHttpError('Complaint record not found.', 404);
    }

    const [staffUser] = await tx
      .select()
      .from(users)
      .where(
        and(
          eq(users.uid, input.assignedStaffUid.trim()),
          eq(users.role, 'staff'),
          eq(users.isActive, true)
        )
      )
      .limit(1);

    if (!staffUser) {
      throw new RepositoryHttpError(
        'Selected technician is not an active staff member.',
        400
      );
    }

    const now = new Date();
    const nextStatus: ComplaintStatus =
      target.status === 'Pending' || target.status === 'Reopened'
        ? 'In Progress'
        : target.status;

    const [updated] = await tx
      .update(complaints)
      .set({
        status: nextStatus,
        assignedStaffUid: staffUser.uid,
        assignedStaffName: staffUser.name,
        updatedAt: now,
      })
      .where(eq(complaints.id, target.id))
      .returning();

    const [insertedUpdate] = await tx
      .insert(complaintUpdates)
      .values({
        id: `upd-${crypto.randomUUID()}`,
        complaintId: target.id,
        status: nextStatus,
        comment: input.comment.trim(),
        isInternal: Boolean(input.isInternal),
        updatedByUid: actor.uid,
        updatedByName: actor.name,
        updatedByRole: 'admin',
        createdAt: now,
      })
      .returning();

    return {
      complaint: mapComplaintRow(updated),
      updateEntry: mapUpdateRow(insertedUpdate),
      previousStatus: target.status,
      previousStaffUid: target.assignedStaffUid ?? undefined,
    };
  });
}

export async function verifyComplaintForStudent(
  input: VerifyComplaintFormValues,
  actor: UserProfile
): Promise<StatusMutationResult> {
  if (actor.role !== 'student') {
    throw new RepositoryHttpError(
      'Only the submitting student can confirm or reopen resolution.',
      403
    );
  }

  const db = getDb();
  return db.transaction(async (tx) => {
    const [target] = await tx
      .select()
      .from(complaints)
      .where(eq(complaints.id, input.complaintId))
      .limit(1);

    if (!target) {
      throw new RepositoryHttpError('Complaint record not found.', 404);
    }
    if (target.userId !== actor.uid) {
      throw new RepositoryHttpError(
        'You can only verify your own submitted complaints.',
        403
      );
    }
    if (target.status !== 'Awaiting Verification') {
      throw new RepositoryHttpError(
        'This complaint is not currently awaiting your verification.',
        400
      );
    }

    const now = new Date();
    const isConfirm = input.action === 'confirm';
    const nextStatus: ComplaintStatus = isConfirm ? 'Resolved' : 'Reopened';
    const comment =
      input.comment?.trim() ||
      (isConfirm
        ? `${actor.name} confirmed that the issue has been resolved.`
        : `${actor.name} reopened this complaint because the issue persists.`);

    const [updated] = await tx
      .update(complaints)
      .set({
        status: nextStatus,
        reopenedCount: isConfirm
          ? target.reopenedCount
          : target.reopenedCount + 1,
        resolvedAt: isConfirm ? now : null,
        updatedAt: now,
      })
      .where(
        and(
          eq(complaints.id, target.id),
          eq(complaints.status, 'Awaiting Verification')
        )
      )
      .returning();

    if (!updated) {
      throw new RepositoryHttpError(
        'This ticket changed while you were verifying. Refresh and try again.',
        409
      );
    }

    const [insertedUpdate] = await tx
      .insert(complaintUpdates)
      .values({
        id: `upd-${crypto.randomUUID()}`,
        complaintId: target.id,
        status: nextStatus,
        comment,
        isInternal: false,
        updatedByUid: actor.uid,
        updatedByName: actor.name,
        updatedByRole: 'student',
        createdAt: now,
      })
      .returning();

    return {
      complaint: mapComplaintRow(updated),
      updateEntry: mapUpdateRow(insertedUpdate),
      previousStatus: target.status,
      previousStaffUid: target.assignedStaffUid ?? undefined,
    };
  });
}

export async function listComplaintNotificationLogsForActor(
  complaintId: string,
  actor: UserProfile
): Promise<NotificationLogEntry[]> {
  if (actor.role === 'student') {
    throw new RepositoryHttpError(
      'Notification dispatch logs are restricted to staff and administrators.',
      403
    );
  }

  const db = getDb();
  const [parent] = await db
    .select()
    .from(complaints)
    .where(eq(complaints.id, complaintId))
    .limit(1);

  if (!parent) {
    throw new RepositoryHttpError('Complaint record not found.', 404);
  }
  if (!canActorReadComplaint(parent, actor)) {
    throw new RepositoryHttpError(
      'You do not have permission to view notification logs for this ticket.',
      403
    );
  }

  const rows = await db
    .select()
    .from(notificationLogs)
    .where(eq(notificationLogs.complaintId, complaintId))
    .orderBy(desc(notificationLogs.createdAt))
    .limit(50);

  return rows.map((row) => ({
    id: row.id,
    complaintId: row.complaintId,
    eventType: row.eventType,
    recipientEmail: row.recipientEmail,
    recipientRole: row.recipientRole,
    subject: row.subject,
    status: row.status,
    provider: row.provider,
    errorMessage: row.errorMessage ?? undefined,
    createdAt: row.createdAt.toISOString(),
  }));
}
