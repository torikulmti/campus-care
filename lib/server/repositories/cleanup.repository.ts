import { inArray } from 'drizzle-orm';
import { getServerAppConfig } from '@/config/app.config';
import { getDb } from '@/db';
import { complaintAttachments, complaints, users } from '@/db/schema';
import type { AdminCleanupScope } from '@/lib/domain/constants';
import type { AdminCleanupResult } from '@/lib/ports/contracts';
import { deleteBlobsByPathname } from '@/lib/server/storage/vercel-blob';
import { isSyntheticDemoEmail } from './user.repository';

async function collectAttachmentPathnames(
  complaintIds: string[]
): Promise<string[]> {
  if (complaintIds.length === 0) return [];
  const db = getDb();
  const rows = await db
    .select({ pathname: complaintAttachments.pathname })
    .from(complaintAttachments)
    .where(inArray(complaintAttachments.complaintId, complaintIds));
  return rows
    .map((row) => row.pathname)
    .filter((pathname): pathname is string => Boolean(pathname));
}

export async function runAdminCleanup(
  scope: AdminCleanupScope,
  options: { actorUid?: string } = {}
): Promise<AdminCleanupResult> {
  const db = getDb();
  const result: AdminCleanupResult = {
    scope,
    deletedComplaints: 0,
    deletedUsers: 0,
    deletedBlobs: 0,
    skippedUsers: 0,
  };
  let pathnames: string[] = [];

  if (scope === 'all-complaints' || scope === 'wipe-test-data') {
    const allComplaints = await db
      .select({ id: complaints.id })
      .from(complaints);
    const ids = allComplaints.map((row) => row.id);
    pathnames = await collectAttachmentPathnames(ids);
    if (ids.length > 0) {
      const deleted = await db
        .delete(complaints)
        .where(inArray(complaints.id, ids))
        .returning({ id: complaints.id });
      result.deletedComplaints = deleted.length;
    }
  }

  if (scope === 'demo-seed') {
    const allUsers = await db
      .select({ uid: users.uid, email: users.email })
      .from(users);
    const demoUids = allUsers
      .filter(
        (row) => row.uid.startsWith('demo-') || isSyntheticDemoEmail(row.email)
      )
      .map((row) => row.uid);
    const demoUidSet = new Set(demoUids);

    const allComplaints = await db
      .select({ id: complaints.id, userId: complaints.userId })
      .from(complaints);
    const demoComplaintIds = allComplaints
      .filter(
        (row) => row.id.startsWith('cmp-rmu-') || demoUidSet.has(row.userId)
      )
      .map((row) => row.id);

    pathnames = await collectAttachmentPathnames(demoComplaintIds);
    if (demoComplaintIds.length > 0) {
      const deletedComplaints = await db
        .delete(complaints)
        .where(inArray(complaints.id, demoComplaintIds))
        .returning({ id: complaints.id });
      result.deletedComplaints = deletedComplaints.length;
    }
    if (demoUids.length > 0) {
      const deletedUsers = await db
        .delete(users)
        .where(inArray(users.uid, demoUids))
        .returning({ uid: users.uid });
      result.deletedUsers = deletedUsers.length;
    }
  }

  if (scope === 'non-admin-users' || scope === 'wipe-test-data') {
    const { auth } = getServerAppConfig();
    const onlyNonAdmins = scope === 'non-admin-users';
    const allUsers = await db
      .select({ uid: users.uid, email: users.email, role: users.role })
      .from(users);
    const candidates = allUsers.filter(
      (row) =>
        (!onlyNonAdmins || row.role !== 'admin') &&
        row.uid !== options.actorUid &&
        !auth.adminBootstrapEmails.includes(row.email.toLowerCase())
    );

    const complaintOwners = await db
      .selectDistinct({ userId: complaints.userId })
      .from(complaints);
    const ownersWithComplaints = new Set(
      complaintOwners.map((row) => row.userId)
    );
    const deletableUids = candidates
      .filter((row) => !ownersWithComplaints.has(row.uid))
      .map((row) => row.uid);
    result.skippedUsers = candidates.length - deletableUids.length;

    if (deletableUids.length > 0) {
      const deletedUsers = await db
        .delete(users)
        .where(inArray(users.uid, deletableUids))
        .returning({ uid: users.uid });
      result.deletedUsers += deletedUsers.length;
    }
  }

  result.deletedBlobs = await deleteBlobsByPathname(pathnames);
  return result;
}
