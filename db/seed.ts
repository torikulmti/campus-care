import 'dotenv/config';
import { sql } from 'drizzle-orm';
import {
  DEMO_ADMIN_USER,
  DEMO_STAFF_USER,
  DEMO_STUDENT_USER,
  SEED_COMPLAINTS,
  SEED_UPDATES,
  STAFF_DIRECTORY,
} from '@/lib/domain/seed-data';
import { getDb, getPgPool } from './index';
import { complaints, complaintUpdates, users } from './schema';

async function main() {
  const db = getDb();

  // 1. Seed starter users (Student, Staff directory, Admin) idempotently
  const seedUsers = [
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
    // Extra seeded reporters referenced in SEED_COMPLAINTS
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

  for (const user of seedUsers) {
    await db
      .insert(users)
      .values(user)
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          name: sql`excluded.name`,
          email: sql`excluded.email`,
          department: sql`excluded.department`,
          specialty: sql`excluded.specialty`,
        },
      });
  }

  // 2. Seed sample complaints idempotently
  for (const item of SEED_COMPLAINTS) {
    await db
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
        assignedStaffUid: item.assignedStaffUid ?? null,
        assignedStaffName: item.assignedStaffName ?? null,
        reopenedCount: item.reopenedCount ?? 0,
        resolvedAt:
          item.status === 'Resolved' ? new Date(item.updatedAt) : null,
        createdAt: new Date(item.createdAt),
        updatedAt: new Date(item.updatedAt),
      })
      .onConflictDoNothing({ target: complaints.id });
  }

  // 3. Seed timeline updates idempotently
  for (const entries of Object.values(SEED_UPDATES)) {
    for (const entry of entries) {
      await db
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
        .onConflictDoNothing({ target: complaintUpdates.id });
    }
  }

  console.log('Smart Campus IS PostgreSQL seed completed.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await getPgPool().end();
  });
