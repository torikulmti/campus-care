import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { getServerAppConfig } from '@/config/app.config';
import { getDb } from '@/db';
import {
  complaintAttachments,
  complaints,
  users,
  type UserRow,
} from '@/db/schema';
import { deleteBlobsByPathname } from '@/lib/server/storage/vercel-blob';
import { resolveNotificationEmails } from '@/lib/domain/formatters';
import type { ProvisionStaffFormValues } from '@/lib/domain/schemas';
import type {
  StaffDirectoryMember,
  UserProfile,
  UserRole,
} from '@/lib/domain/types';
import type {
  AdminUserRecord,
  UpdateProfileInput,
} from '@/lib/ports/contracts';
import type { VerifiedFirebaseClaims } from '@/lib/server/auth/verify';
import { isUniqueViolation } from '@/lib/server/errors';

const SYNTHETIC_DEMO_EMAILS = new Set([
  'rafiqul.islam@rmu.edu.bd',
  'admin.ops@rmu.edu.bd',
  'farhana.akter@rmu.edu.bd',
  'kamrul.hasan@rmu.edu.bd',
  'tanvir.ahmed@rmu.edu.bd',
  'farhana.bba@rmu.edu.bd',
  'sajidul.islam@rmu.edu.bd',
]);

export function isSyntheticDemoEmail(email: string): boolean {
  return SYNTHETIC_DEMO_EMAILS.has(email.trim().toLowerCase());
}

export class AdminGuardError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'AdminGuardError';
    this.status = status;
  }
}

function assertCanClaimByEmail(
  row: UserRow,
  claims: VerifiedFirebaseClaims
): void {
  if (isSyntheticDemoEmail(row.email)) {
    throw new AdminGuardError(
      'Demo accounts cannot be claimed. Sign in with a real campus account.',
      403
    );
  }
  if (row.role !== 'student' && !claims.emailVerified) {
    throw new AdminGuardError(
      'Verify your email before activating this account. Use the verification link sent to your inbox, then sign in again.',
      403
    );
  }
}

export function mapUserRowToProfile(row: UserRow): UserProfile {
  return {
    uid: row.uid,
    name: row.name,
    email: row.email,
    universityEmail: row.universityEmail ?? undefined,
    notificationChannel: row.notificationChannel,
    role: row.role,
    studentId: row.studentId ?? undefined,
    department: row.department ?? undefined,
    specialty: row.specialty.length > 0 ? row.specialty : undefined,
    photoURL: row.photoUrl ?? undefined,
    createdAt: row.createdAt.toISOString(),
  };
}

function isBootstrappedAdmin(email: string, emailVerified: boolean): boolean {
  if (!emailVerified) return false;
  const { auth } = getServerAppConfig();
  return auth.adminBootstrapEmails.includes(email.toLowerCase());
}

export async function syncSessionUser(
  claims: VerifiedFirebaseClaims,
  extra?: { name?: string; studentId?: string; department?: string }
): Promise<UserProfile> {
  const db = getDb();
  const normalizedEmail = claims.email.toLowerCase();
  const bootstrappedAdmin = isBootstrappedAdmin(
    normalizedEmail,
    claims.emailVerified
  );

  // 1. Lookup by exact Firebase UID
  const [byUid] = await db
    .select()
    .from(users)
    .where(eq(users.uid, claims.uid))
    .limit(1);

  if (byUid) {
    if (!byUid.isActive) {
      throw new AdminGuardError(
        'This account has been deactivated. Contact a campus administrator.',
        403
      );
    }
    const nextRole =
      bootstrappedAdmin && byUid.role !== 'admin' ? 'admin' : byUid.role;
    const nextName = extra?.name?.trim() || byUid.name;
    const nextStudentId = extra?.studentId?.trim() || byUid.studentId;
    const nextDept = extra?.department?.trim() || byUid.department;
    const nextPhoto = claims.photoURL || byUid.photoUrl;

    if (
      nextRole !== byUid.role ||
      nextName !== byUid.name ||
      nextStudentId !== byUid.studentId ||
      nextDept !== byUid.department ||
      nextPhoto !== byUid.photoUrl
    ) {
      const [updated] = await db
        .update(users)
        .set({
          role: nextRole,
          name: nextName,
          studentId: nextStudentId,
          department: nextDept,
          photoUrl: nextPhoto,
          updatedAt: new Date(),
        })
        .where(eq(users.id, byUid.id))
        .returning();
      return mapUserRowToProfile(updated);
    }

    return mapUserRowToProfile(byUid);
  }

  // 2. Lookup by email (handles pre-provisioned Staff accounts seamlessly)
  const [byEmail] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (byEmail) {
    if (!byEmail.isActive) {
      throw new AdminGuardError(
        'This account has been deactivated. Contact a campus administrator.',
        403
      );
    }
    assertCanClaimByEmail(byEmail, claims);
    const nextRole =
      bootstrappedAdmin && byEmail.role !== 'admin' ? 'admin' : byEmail.role;
    const [bound] = await db
      .update(users)
      .set({
        uid: claims.uid,
        role: nextRole,
        name: extra?.name?.trim() || claims.name || byEmail.name,
        studentId: extra?.studentId?.trim() || byEmail.studentId,
        department: extra?.department?.trim() || byEmail.department,
        photoUrl: claims.photoURL || byEmail.photoUrl,
        updatedAt: new Date(),
      })
      .where(eq(users.id, byEmail.id))
      .returning();
    return mapUserRowToProfile(bound);
  }

  // 3. Create new user record
  const displayName =
    extra?.name?.trim() ||
    claims.name?.trim() ||
    normalizedEmail.split('@')[0] ||
    'Campus Student';

  let created: UserRow | undefined;
  try {
    [created] = await db
      .insert(users)
      .values({
        id: `usr-${crypto.randomUUID()}`,
        uid: claims.uid,
        name: displayName,
        email: normalizedEmail,
        role: bootstrappedAdmin ? 'admin' : 'student',
        studentId: extra?.studentId?.trim() || null,
        department: extra?.department?.trim() || null,
        specialty: [],
        photoUrl: claims.photoURL || null,
      })
      .onConflictDoNothing({ target: users.uid })
      .returning();
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
  }

  if (created) {
    return mapUserRowToProfile(created);
  }

  const [racedByUid] = await db
    .select()
    .from(users)
    .where(eq(users.uid, claims.uid))
    .limit(1);
  if (racedByUid) {
    if (!racedByUid.isActive) {
      throw new AdminGuardError(
        'This account has been deactivated. Contact a campus administrator.',
        403
      );
    }
    return mapUserRowToProfile(racedByUid);
  }

  const [racedByEmail] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);
  if (racedByEmail) {
    if (!racedByEmail.isActive) {
      throw new AdminGuardError(
        'This account has been deactivated. Contact a campus administrator.',
        403
      );
    }
    assertCanClaimByEmail(racedByEmail, claims);
    const [bound] = await db
      .update(users)
      .set({ uid: claims.uid, updatedAt: new Date() })
      .where(eq(users.id, racedByEmail.id))
      .returning();
    return mapUserRowToProfile(bound);
  }

  throw new Error('Unable to create user profile. Please retry sign-in.');
}

export async function updateUserProfileRecord(
  uid: string,
  input: UpdateProfileInput
): Promise<UserProfile> {
  const db = getDb();
  const normalizedUniEmail = input.universityEmail?.trim().toLowerCase() || null;
  const channel = input.notificationChannel ?? 'login';

  const [updated] = await db
    .update(users)
    .set({
      name: input.name.trim(),
      studentId: input.studentId?.trim() || null,
      department: input.department?.trim() || null,
      universityEmail: normalizedUniEmail,
      notificationChannel:
        channel === 'university' && !normalizedUniEmail ? 'login' : channel,
      updatedAt: new Date(),
    })
    .where(eq(users.uid, uid))
    .returning();

  if (!updated) {
    throw new Error('User profile not found.');
  }

  return mapUserRowToProfile(updated);
}

export async function listStaffDirectoryRecords(): Promise<
  StaffDirectoryMember[]
> {
  const db = getDb();
  const rows = await db
    .select()
    .from(users)
    .where(and(eq(users.role, 'staff'), eq(users.isActive, true)));

  return rows.map((row) => ({
    uid: row.uid,
    name: row.name,
    email: row.email,
    department: row.department || 'Campus Maintenance',
    specialty: row.specialty.length > 0 ? row.specialty : ['IT'],
  }));
}

export async function provisionStaffRecord(
  input: ProvisionStaffFormValues
): Promise<StaffDirectoryMember> {
  const db = getDb();
  const email = input.email.trim().toLowerCase();

  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing) {
    if (existing.role === 'admin') {
      throw new AdminGuardError(
        'This email belongs to an administrator. Use Team & Access role controls instead of staff provisioning.',
        403
      );
    }
    const [updated] = await db
      .update(users)
      .set({
        name: input.name.trim(),
        role: 'staff',
        department: input.department.trim(),
        specialty: input.specialty,
        updatedAt: new Date(),
      })
      .where(eq(users.id, existing.id))
      .returning();

    return {
      uid: updated.uid,
      name: updated.name,
      email: updated.email,
      department: updated.department || input.department.trim(),
      specialty: updated.specialty,
    };
  }

  const pendingUid = `pending-${crypto.randomUUID()}`;
  const [created] = await db
    .insert(users)
    .values({
      id: `usr-${crypto.randomUUID()}`,
      uid: pendingUid,
      name: input.name.trim(),
      email,
      role: 'staff',
      department: input.department.trim(),
      specialty: input.specialty,
      isActive: true,
    })
    .returning();

  return {
    uid: created.uid,
    name: created.name,
    email: created.email,
    department: created.department || input.department.trim(),
    specialty: created.specialty,
  };
}

export async function listAdminRecipientEmails(): Promise<string[]> {
  const db = getDb();
  const { auth } = getServerAppConfig();

  const adminRows = await db
    .select({
      uid: users.uid,
      email: users.email,
      universityEmail: users.universityEmail,
      notificationChannel: users.notificationChannel,
    })
    .from(users)
    .where(and(eq(users.role, 'admin'), eq(users.isActive, true)));

  const merged = new Set<string>(auth.adminBootstrapEmails);
  for (const row of adminRows) {
    if (row.uid.startsWith('demo-') || isSyntheticDemoEmail(row.email)) {
      continue;
    }
    for (const target of resolveNotificationEmails(row)) {
      if (!isSyntheticDemoEmail(target)) {
        merged.add(target);
      }
    }
  }

  return Array.from(merged);
}

export async function findUserNotificationEmailsByUid(
  uid: string
): Promise<string[]> {
  const db = getDb();
  const [row] = await db
    .select({
      uid: users.uid,
      email: users.email,
      universityEmail: users.universityEmail,
      notificationChannel: users.notificationChannel,
    })
    .from(users)
    .where(eq(users.uid, uid))
    .limit(1);

  if (!row) return [];
  return resolveNotificationEmails(row).filter(
    (addr) => !isSyntheticDemoEmail(addr)
  );
}

export async function findStaffEmailByUid(uid: string): Promise<string | null> {
  const emails = await findUserNotificationEmailsByUid(uid);
  return emails[0] ?? null;
}

function toAdminUserRecord(row: UserRow): AdminUserRecord {
  const { auth } = getServerAppConfig();
  return {
    uid: row.uid,
    name: row.name,
    email: row.email,
    role: row.role,
    department: row.department ?? undefined,
    studentId: row.studentId ?? undefined,
    isActive: row.isActive,
    pendingActivation: row.uid.startsWith('pending-'),
    isBootstrapAdmin: auth.adminBootstrapEmails.includes(
      row.email.toLowerCase()
    ),
    isDemoSeed:
      row.uid.startsWith('demo-') || isSyntheticDemoEmail(row.email),
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listAdminUsers(): Promise<AdminUserRecord[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(users)
    .orderBy(asc(users.createdAt))
    .limit(500);
  return rows.map(toAdminUserRecord);
}


export interface AdminUserPatch {
  role?: UserRole;
  isActive?: boolean;
}

export async function updateAdminUserRecord(
  actor: UserProfile,
  targetUid: string,
  patch: AdminUserPatch
): Promise<AdminUserRecord> {
  const db = getDb();
  const updated = await db.transaction(async (tx) => {
    const [target] = await tx
      .select()
      .from(users)
      .where(eq(users.uid, targetUid))
      .limit(1)
      .for('update');
    if (!target) {
      throw new AdminGuardError('User not found.', 404);
    }

    const nextRole = patch.role ?? target.role;
    const demotingAdmin = target.role === 'admin' && nextRole !== 'admin';
    if (demotingAdmin) {
      if (actor.uid === target.uid) {
        throw new AdminGuardError(
          'You cannot demote yourself. Ask another administrator.',
          400
        );
      }
      const { auth } = getServerAppConfig();
      if (auth.adminBootstrapEmails.includes(target.email.toLowerCase())) {
        throw new AdminGuardError(
          'Bootstrap administrators are managed via ADMIN_BOOTSTRAP_EMAILS, not here.',
          403
        );
      }
      await tx.execute(sql`SELECT pg_advisory_xact_lock(727272)`);
      const activeAdmins = await tx
        .select({ uid: users.uid })
        .from(users)
        .where(and(eq(users.role, 'admin'), eq(users.isActive, true)));
      if (activeAdmins.length <= 1) {
        throw new AdminGuardError(
          'Cannot remove the last active administrator.',
          400
        );
      }
    }

    let nextActive = target.isActive;
    if (patch.isActive !== undefined) {
      if (actor.uid === target.uid && !patch.isActive) {
        throw new AdminGuardError(
          'You cannot deactivate your own account.',
          400
        );
      }
      if (nextRole !== 'staff') {
        throw new AdminGuardError(
          'Only staff accounts can be deactivated or reactivated here.',
          400
        );
      }
      nextActive = patch.isActive;
    }

    if (nextRole === target.role && nextActive === target.isActive) {
      return target;
    }

    const [row] = await tx
      .update(users)
      .set({ role: nextRole, isActive: nextActive, updatedAt: new Date() })
      .where(eq(users.id, target.id))
      .returning();
    return row;
  });
  return toAdminUserRecord(updated);
}

export async function deleteAdminUserRecord(
  actor: UserProfile,
  targetUid: string
): Promise<{ deletedComplaints: number }> {
  const db = getDb();
  const { pathnames, deletedComplaints } = await db.transaction(async (tx) => {
    const [target] = await tx
      .select()
      .from(users)
      .where(eq(users.uid, targetUid))
      .limit(1)
      .for('update');
    if (!target) {
      throw new AdminGuardError('User not found.', 404);
    }
    if (actor.uid === target.uid) {
      throw new AdminGuardError('You cannot delete your own account.', 400);
    }
    const { auth } = getServerAppConfig();
    if (auth.adminBootstrapEmails.includes(target.email.toLowerCase())) {
      throw new AdminGuardError(
        'Bootstrap administrators are managed via ADMIN_BOOTSTRAP_EMAILS and cannot be deleted here.',
        403
      );
    }
    if (target.role === 'admin') {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(727272)`);
      const activeAdmins = await tx
        .select({ uid: users.uid })
        .from(users)
        .where(and(eq(users.role, 'admin'), eq(users.isActive, true)));
      if (activeAdmins.length <= 1) {
        throw new AdminGuardError(
          'Cannot delete the last active administrator.',
          400
        );
      }
    }

    const ownedComplaints = await tx
      .select({ id: complaints.id })
      .from(complaints)
      .where(eq(complaints.userId, target.uid));
    const ownedIds = ownedComplaints.map((row) => row.id);
    let ownedPathnames: string[] = [];
    if (ownedIds.length > 0) {
      const attachmentRows = await tx
        .select({ pathname: complaintAttachments.pathname })
        .from(complaintAttachments)
        .where(inArray(complaintAttachments.complaintId, ownedIds));
      ownedPathnames = attachmentRows
        .map((row) => row.pathname)
        .filter((pathname): pathname is string => Boolean(pathname));
      await tx.delete(complaints).where(inArray(complaints.id, ownedIds));
    }

    await tx.delete(users).where(eq(users.id, target.id));
    return { pathnames: ownedPathnames, deletedComplaints: ownedIds.length };
  });

  await deleteBlobsByPathname(pathnames);
  return { deletedComplaints };
}

export async function updateUserRoleRecord(
  actor: UserProfile,
  targetUid: string,
  role: UserRole
): Promise<AdminUserRecord> {
  return updateAdminUserRecord(actor, targetUid, { role });
}

export async function setUserActiveRecord(
  actor: UserProfile,
  targetUid: string,
  isActive: boolean
): Promise<AdminUserRecord> {
  return updateAdminUserRecord(actor, targetUid, { isActive });
}

export async function getStaffDirectoryMemberRecord(
  uid: string
): Promise<StaffDirectoryMember | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(users)
    .where(and(eq(users.uid, uid), eq(users.role, 'staff')))
    .limit(1);
  if (!row) return null;
  return {
    uid: row.uid,
    name: row.name,
    email: row.email,
    department: row.department || 'Campus Maintenance',
    specialty: row.specialty.length > 0 ? row.specialty : ['IT'],
  };
}
