import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCategoryBreakdown,
  computeDashboardMetrics,
  computeDepartmentMatrix,
  computeStaffWorkloadMatrix,
  escapeCsvCell,
  filterAndSortComplaints,
  generateReferenceCode,
  getStatusStepIndex,
  normalizeComplaintAttachments,
  resolveNotificationEmails,
  serializeComplaintsToCsv,
} from './complaints';
import {
  createComplaintSchema,
  MAX_ATTACHMENT_DATA_URL_CHARS,
  updateProfileSchema,
  verifyComplaintSchema,
} from './schemas';
import { SEED_COMPLAINTS, STAFF_DIRECTORY } from './seed-data';

test('Dashboard metrics accurately compute totals, resolution rate, and unassigned open tickets', () => {
  const metrics = computeDashboardMetrics(SEED_COMPLAINTS);
  assert.equal(metrics.total, SEED_COMPLAINTS.length);
  assert.equal(
    metrics.pending +
      metrics.inProgress +
      metrics.awaitingVerification +
      metrics.reopened +
      metrics.resolved,
    metrics.total
  );
  assert.equal(metrics.unassignedCount, 2);
});

test('verifyComplaintSchema enforces reopen reason and getStatusStepIndex maps all 5 states', () => {
  assert.equal(
    verifyComplaintSchema.safeParse({
      complaintId: 'cmp-1',
      action: 'confirm',
    }).success,
    true
  );
  assert.equal(
    verifyComplaintSchema.safeParse({
      complaintId: 'cmp-1',
      action: 'reopen',
      comment: 'no',
    }).success,
    false
  );
  assert.equal(
    verifyComplaintSchema.safeParse({
      complaintId: 'cmp-1',
      action: 'reopen',
      comment: 'Projector still flickers during lecture.',
    }).success,
    true
  );

  assert.equal(getStatusStepIndex('Pending'), 0);
  assert.equal(getStatusStepIndex('In Progress'), 1);
  assert.equal(getStatusStepIndex('Reopened'), 1);
  assert.equal(getStatusStepIndex('Awaiting Verification'), 2);
  assert.equal(getStatusStepIndex('Resolved'), 3);
});

test('Department and Staff Workload matrices compute accurate counts per unit', () => {
  const deptMatrix = computeDepartmentMatrix(SEED_COMPLAINTS);
  assert.equal(deptMatrix.length, 6);
  const itRow = deptMatrix.find((r) => r.category === 'IT');
  assert.ok(itRow && itRow.total === 3);

  const staffMatrix = computeStaffWorkloadMatrix(
    SEED_COMPLAINTS,
    [...STAFF_DIRECTORY]
  );
  assert.equal(staffMatrix.length, STAFF_DIRECTORY.length);
  const leadTech = staffMatrix.find((s) => s.staffUid === 'demo-staff-rmu-01');
  assert.ok(leadTech && leadTech.assignedTotal === 4);
});

test('filterAndSortComplaints filters cleanly by assignment, category, status, and search', () => {
  const unassigned = filterAndSortComplaints(SEED_COMPLAINTS, {
    assignment: 'Unassigned',
  });
  assert.equal(unassigned.length, 2);

  const assignedIt = filterAndSortComplaints(SEED_COMPLAINTS, {
    category: 'IT',
    assignment: 'Assigned',
  });
  assert.equal(assignedIt.length, 3);
});

test('createComplaintSchema enforces attachment cap (<= 3) and safe image dataUrl prefix', () => {
  const validPhoto = {
    id: 'att-1',
    name: 'lab-projector.jpg',
    mimeType: 'image/jpeg' as const,
    sizeKb: 24,
    dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
  };

  const ok = createComplaintSchema.safeParse({
    title: 'Projector cable broken in Lab 302',
    category: 'IT',
    location: 'Building 1, Lab 302',
    priority: 'High',
    description:
      'HDMI cable at the podium is frayed and loses signal during classes.',
    attachments: [validPhoto],
  });
  assert.equal(ok.success, true);

  const tooMany = createComplaintSchema.safeParse({
    title: 'Too many photos test',
    category: 'IT',
    location: 'Building 1, Lab 302',
    priority: 'Medium',
    description:
      'Testing that more than 3 photo attachments are rejected cleanly.',
    attachments: [validPhoto, validPhoto, validPhoto, validPhoto],
  });
  assert.equal(tooMany.success, false);

  const oversized = createComplaintSchema.safeParse({
    title: 'Oversized payload test',
    category: 'IT',
    location: 'Building 1, Lab 302',
    priority: 'Low',
    description:
      'Testing that oversized base64 strings above 90KB are rejected.',
    attachments: [
      {
        ...validPhoto,
        dataUrl: `data:image/jpeg;base64,${'A'.repeat(MAX_ATTACHMENT_DATA_URL_CHARS + 10)}`,
      },
    ],
  });
  assert.equal(oversized.success, false);
});

test('CSV export neutralizes spreadsheet formula injection and includes staff assignment', () => {
  assert.equal(escapeCsvCell('=CMD()'), `"'=CMD()"`);
  assert.equal(escapeCsvCell('+SUM(A1:A2)'), `"'+SUM(A1:A2)"`);
  const csv = serializeComplaintsToCsv(SEED_COMPLAINTS.slice(0, 2));
  assert.match(csv, /"Assigned Staff"/);
  assert.match(csv, /Engr\. Rafiqul Islam/);
  assert.match(csv, /Unassigned/);
});

test('normalizeComplaintAttachments supports both modern array and legacy single image field', () => {
  const legacy = normalizeComplaintAttachments({
    id: 'cmp-legacy',
    attachmentDataUrl: 'data:image/jpeg;base64,AAAA',
    attachmentName: 'old-photo.jpg',
  });
  assert.equal(legacy.length, 1);
  assert.equal(legacy[0].name, 'old-photo.jpg');
});

test('generateReferenceCode and category breakdown return stable outputs', () => {
  assert.equal(
    generateReferenceCode(new Date('2026-03-15T00:00:00Z'), 42),
    'RMU-2026-0042'
  );
  const breakdown = computeCategoryBreakdown(SEED_COMPLAINTS);
  assert.ok(breakdown.length > 0);
});

test('resolveNotificationEmails and updateProfileSchema support dual-email routing', () => {
  assert.deepEqual(
    resolveNotificationEmails({
      email: 'student@gmail.com',
      universityEmail: '2023018@rmu.edu.bd',
      notificationChannel: 'login',
    }),
    ['student@gmail.com']
  );

  assert.deepEqual(
    resolveNotificationEmails({
      email: 'student@gmail.com',
      universityEmail: '2023018@rmu.edu.bd',
      notificationChannel: 'university',
    }),
    ['2023018@rmu.edu.bd']
  );

  assert.deepEqual(
    resolveNotificationEmails({
      email: 'student@gmail.com',
      universityEmail: '2023018@rmu.edu.bd',
      notificationChannel: 'both',
    }),
    ['student@gmail.com', '2023018@rmu.edu.bd']
  );

  // Deduplicates when university email matches login email
  assert.deepEqual(
    resolveNotificationEmails({
      email: '2023018@rmu.edu.bd',
      universityEmail: '2023018@rmu.edu.bd',
      notificationChannel: 'both',
    }),
    ['2023018@rmu.edu.bd']
  );

  const invalidUniSelection = updateProfileSchema.safeParse({
    name: 'Md. Torikul Islam',
    universityEmail: '',
    notificationChannel: 'university',
  });
  assert.equal(invalidUniSelection.success, false);

  const validDualEmail = updateProfileSchema.safeParse({
    name: 'Md. Torikul Islam',
    universityEmail: '2023018@rmu.edu.bd',
    notificationChannel: 'both',
  });
  assert.equal(validDualEmail.success, true);
});
