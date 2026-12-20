import assert from 'node:assert/strict';
import test from 'node:test';
import { eq } from 'drizzle-orm';
import { getDb, getPgPool } from '@/db';
import { complaints } from '@/db/schema';
import {
  DEMO_ADMIN_USER,
  DEMO_STAFF_USER,
  DEMO_STUDENT_USER,
} from '@/lib/domain/seed-data';
import {
  assignStaffForAdmin,
  createComplaintForStudent,
  validateComplaintAttachment,
  listComplaintNotificationLogsForActor,
  listComplaintsForActor,
  listComplaintUpdatesForActor,
  updateComplaintStatusForActor,
  verifyComplaintForStudent,
} from './complaint.repository';
import { isSyntheticDemoEmail } from './user.repository';

test('server-side attachment validation checks magic bytes against declared MIME', () => {
  const pngDataUrl = 'data:image/png;base64,iVBORw0KGgo=';
  const ok = validateComplaintAttachment({
    id: 'att-test-1',
    name: 'evidence.png',
    mimeType: 'image/png',
    sizeKb: 999,
    dataUrl: pngDataUrl,
  });
  assert.equal(ok.sizeKb, 1);

  assert.throws(
    () =>
      validateComplaintAttachment({
        id: 'att-test-2',
        name: 'fake.jpg',
        mimeType: 'image/jpeg',
        sizeKb: 10,
        dataUrl: pngDataUrl,
      }),
    /image/i
  );
  assert.throws(
    () =>
      validateComplaintAttachment({
        id: 'att-test-3',
        name: 'bad.png',
        mimeType: 'image/png',
        sizeKb: 10,
        dataUrl: 'data:image/png;base64,not-base64!!',
      }),
    /image/i
  );
});

test('PostgreSQL 5-state lifecycle: Submit -> Assign + Internal Note -> Staff Verify -> Student Reopen -> Confirm Resolved', async () => {
  const db = getDb();
  let createdId: string | null = null;

  try {
    // 1. Student submits complaint
    const created = await createComplaintForStudent(
      {
        title: 'Integration test lab projector outage',
        category: 'IT',
        location: 'Building 1, Lab 305',
        priority: 'High',
        description:
          'Testing full end-to-end PostgreSQL complaint lifecycle and student validation.',
      },
      DEMO_STUDENT_USER
    );
    createdId = created.id;
    assert.equal(created.status, 'Pending');

    // Verify 3-way isolation: unassigned ticket is NOT visible to staff yet
    const staffBefore = await listComplaintsForActor(DEMO_STAFF_USER);
    assert.equal(
      staffBefore.some((c) => c.id === created.id),
      false
    );

    // 2. Admin assigns staff with an INTERNAL note
    const assigned = await assignStaffForAdmin(
      {
        complaintId: created.id,
        assignedStaffUid: DEMO_STAFF_USER.uid,
        assignedStaffName: DEMO_STAFF_USER.name,
        isInternal: true,
        comment: 'Internal note: bring spare HDMI splitter from store.',
      },
      DEMO_ADMIN_USER
    );
    assert.equal(assigned.complaint.status, 'In Progress');

    // Privacy invariant: Student must NOT see isInternal notes, Staff & Admin DO
    const studentUpdates = await listComplaintUpdatesForActor(
      created.id,
      DEMO_STUDENT_USER
    );
    const staffUpdates = await listComplaintUpdatesForActor(
      created.id,
      DEMO_STAFF_USER
    );
    assert.equal(
      studentUpdates.some((u) => u.comment.includes('Internal note')),
      false
    );
    assert.equal(
      staffUpdates.some((u) => u.comment.includes('Internal note')),
      true
    );

    // 3. Staff cannot skip Student verification directly to Resolved
    await assert.rejects(
      () =>
        updateComplaintStatusForActor(
          {
            complaintId: created.id,
            status: 'Resolved',
            isInternal: false,
            comment: 'Trying to close without student check.',
          },
          DEMO_STAFF_USER
        ),
      /Awaiting Verification/
    );

    // 4. Staff marks Awaiting Verification
    const markedVerify = await updateComplaintStatusForActor(
      {
        complaintId: created.id,
        status: 'Awaiting Verification',
        isInternal: false,
        comment: 'Replaced HDMI splitter and tested output.',
      },
      DEMO_STAFF_USER
    );
    assert.equal(markedVerify.complaint.status, 'Awaiting Verification');

    // 5. Student reopens because issue persisted
    const reopened = await verifyComplaintForStudent(
      {
        complaintId: created.id,
        action: 'reopen',
        comment: 'Display still flickers when projector warms up.',
      },
      DEMO_STUDENT_USER
    );
    assert.equal(reopened.complaint.status, 'Reopened');
    assert.equal(reopened.complaint.reopenedCount, 1);

    // 6. Staff fixes again -> Awaiting Verification -> Student confirms Resolved
    await updateComplaintStatusForActor(
      {
        complaintId: created.id,
        status: 'Awaiting Verification',
        isInternal: false,
        comment: 'Replaced projector power board and verified 30 min run.',
      },
      DEMO_STAFF_USER
    );

    const confirmed = await verifyComplaintForStudent(
      {
        complaintId: created.id,
        action: 'confirm',
        comment: 'Works cleanly now, thank you!',
      },
      DEMO_STUDENT_USER
    );
    assert.equal(confirmed.complaint.status, 'Resolved');
    assert.ok(confirmed.complaint.resolvedAt);

    // 7. Terminal Staff lock: Staff cannot modify Resolved ticket
    await assert.rejects(
      () =>
        updateComplaintStatusForActor(
          {
            complaintId: created.id,
            status: 'In Progress',
            isInternal: false,
            comment: 'Attempting post-resolution edit.',
          },
          DEMO_STAFF_USER
        ),
      /locked/
    );

    // 7. Notification audit logs: Student blocked (403), Admin/Staff allowed, real @rmu.edu.bd deliverable
    await assert.rejects(
      () => listComplaintNotificationLogsForActor(created.id, DEMO_STUDENT_USER),
      /restricted/
    );
    const adminLogs = await listComplaintNotificationLogsForActor(
      created.id,
      DEMO_ADMIN_USER
    );
    assert.ok(Array.isArray(adminLogs));
    assert.equal(isSyntheticDemoEmail(DEMO_STUDENT_USER.email), false);
    assert.equal(isSyntheticDemoEmail('2023018@rmu.edu.bd'), false);
  } finally {
    if (createdId) {
      await db.delete(complaints).where(eq(complaints.id, createdId));
    }
    await getPgPool().end();
  }
});
