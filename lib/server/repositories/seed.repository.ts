import { eq } from 'drizzle-orm';
import {
  DEMO_ADMIN_USER,
  DEMO_STAFF_USER,
  DEMO_STUDENT_USER,
  SEED_COMPLAINTS,
  SEED_UPDATES,
  STAFF_DIRECTORY,
} from '@/lib/domain/seed-data';
import type { AdminSeedResult } from '@/lib/ports/contracts';
import { getDb } from '@/db';
import { complaints, complaintUpdates, users } from '@/db/schema';

function buildSeedUsers() {
  return [
    {
      id: DEMO_STUDENT_USER.uid,
      uid: DEMO_STUDENT_USER.uid,
      name: DEMO_STUDENT_USER.name,
      email: DEMO_STUDENT_USER.email.toLowerCase(),
      role: 'student' as const,
      studentId: DEMO_STUDENT_USER.studentId ?? null,
      department: DEMO_STUDENT_USER.department ?? null,
      specialty: [],
      createdAt: new Date(DEMO_STUDENT_USER.createdAt),
    },
    {
      id: DEMO_ADMIN_USER.uid,
      uid: DEMO_ADMIN_USER.uid,
      name: DEMO_ADMIN_USER.name,
      email: DEMO_ADMIN_USER.email.toLowerCase(),
      role: 'admin' as const,
      studentId: DEMO_ADMIN_USER.studentId ?? null,
      department: DEMO_ADMIN_USER.department ?? null,
      specialty: [],
      createdAt: new Date(DEMO_ADMIN_USER.createdAt),
    },
    ...STAFF_DIRECTORY.map((staff) => ({
      id: staff.uid,
      uid: staff.uid,
      name: staff.name,
      email: staff.email.toLowerCase(),
      role: 'staff' as const,
      studentId:
        staff.uid === DEMO_STAFF_USER.uid
          ? (DEMO_STAFF_USER.studentId ?? null)
          : null,
      department: staff.department,
      specialty: [...staff.specialty],
      createdAt: new Date('2025-06-15T08:30:00.000Z'),
    })),
    {
      id: 'demo-student-rmu-02',
      uid: 'demo-student-rmu-02',
      name: 'Tanvir Ahmed',
      email: 'tanvir.ahmed@rmu.edu.bd',
      role: 'student' as const,
      studentId: 'RMU-EEE-2022-044',
      department: 'Electrical & Electronic Engineering',
      specialty: [],
    },
    {
      id: 'demo-student-rmu-03',
      uid: 'demo-student-rmu-03',
      name: 'Farhana Akter (Student)',
      email: 'farhana.bba@rmu.edu.bd',
      role: 'student' as const,
      studentId: 'RMU-BBA-2024-009',
      department: 'Business Administration',
      specialty: [],
    },
    {
      id: 'demo-student-rmu-04',
      uid: 'demo-student-rmu-04',
      name: 'Sajidul Islam',
      email: 'sajidul.islam@rmu.edu.bd',
      role: 'student' as const,
      studentId: 'RMU-ENG-2023-031',
      department: 'English',
      specialty: [],
    },
    {
      id: 'demo-student-rmu-05',
      uid: 'demo-student-rmu-05',
      name: 'Mim Chowdhury',
      email: 'mim.chowdhury@rmu.edu.bd',
      role: 'student' as const,
      studentId: 'RMU-ICT-2023-012',
      department: 'Information & Communication Technology',
      specialty: [],
    },
  ];
}

export async function runDemoSeed(): Promise<AdminSeedResult> {
  const db = getDb();
  const seedUsers = buildSeedUsers();
  const skippedSeedUids = new Set<string>();
  let seededUsers = 0;

  for (const user of seedUsers) {
    const [byUid] = await db
      .select({ uid: users.uid })
      .from(users)
      .where(eq(users.uid, user.uid))
      .limit(1);
    if (byUid) {
      await db
        .update(users)
        .set({
          name: user.name,
          email: user.email,
          department: user.department,
          specialty: user.specialty,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, user.uid));
      seededUsers++;
      continue;
    }

    const [byEmail] = await db
      .select({ uid: users.uid })
      .from(users)
      .where(eq(users.email, user.email))
      .limit(1);
    if (byEmail) {
      skippedSeedUids.add(user.uid);
      continue;
    }

    const inserted = await db
      .insert(users)
      .values(user)
      .onConflictDoNothing()
      .returning({ uid: users.uid });
    if (inserted.length > 0) {
      seededUsers++;
    } else {
      skippedSeedUids.add(user.uid);
    }
  }

  let seededComplaints = 0;
  let skippedComplaints = 0;
  for (const item of SEED_COMPLAINTS) {
    if (skippedSeedUids.has(item.userId)) {
      skippedComplaints++;
      continue;
    }
    const assignedStaffUid =
      item.assignedStaffUid && !skippedSeedUids.has(item.assignedStaffUid)
        ? item.assignedStaffUid
        : null;
    const inserted = await db
      .insert(complaints)
      .values({
        id: item.id,
        referenceCode: item.referenceCode,
        userId: item.userId,
        userName: item.userName,
        userEmail: item.userEmail.toLowerCase(),
        userStudentId: item.userStudentId ?? null,
        title: item.title,
        description: item.description,
        category: item.category,
        location: item.location,
        priority: item.priority,
        status: item.status,
        assignedStaffUid,
        assignedStaffName: item.assignedStaffName ?? null,
        reopenedCount: item.reopenedCount ?? 0,
        resolvedAt:
          item.status === 'Resolved' ? new Date(item.updatedAt) : null,
        createdAt: new Date(item.createdAt),
        updatedAt: new Date(item.updatedAt),
      })
      .onConflictDoNothing({ target: complaints.id })
      .returning({ id: complaints.id });
    if (inserted.length > 0) seededComplaints++;
  }

  const existingComplaintRows = await db
    .select({ id: complaints.id })
    .from(complaints);
  const existingComplaintIds = new Set(
    existingComplaintRows.map((row) => row.id)
  );

  let seededUpdates = 0;
  for (const entries of Object.values(SEED_UPDATES)) {
    for (const entry of entries) {
      if (!existingComplaintIds.has(entry.complaintId)) continue;
      const inserted = await db
        .insert(complaintUpdates)
        .values({
          id: entry.id,
          complaintId: entry.complaintId,
          status: entry.status,
          comment: entry.comment,
          isInternal: Boolean(entry.isInternal),
          updatedByUid: entry.updatedByUid,
          updatedByName: entry.updatedByName,
          updatedByRole: entry.updatedByRole,
          createdAt: new Date(entry.createdAt),
        })
        .onConflictDoNothing({ target: complaintUpdates.id })
        .returning({ id: complaintUpdates.id });
      seededUpdates += inserted.length;
    }
  }

  return {
    seededUsers,
    seededComplaints,
    seededUpdates,
    skippedUsers: skippedSeedUids.size,
    skippedComplaints,
  };
}
