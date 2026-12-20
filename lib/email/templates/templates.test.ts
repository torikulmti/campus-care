import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_COMPLAINTS } from '@/lib/domain/seed-data';
import { renderEmailTemplate } from '../render';
import { ComplaintStatusUpdatedEmail } from './ComplaintStatusUpdatedEmail';
import { ComplaintSubmittedAdminEmail } from './ComplaintSubmittedAdminEmail';
import { ComplaintSubmittedStudentEmail } from './ComplaintSubmittedStudentEmail';
import { StaffAssignedEmail } from './StaffAssignedEmail';
import { StaffInviteEmail } from './StaffInviteEmail';

const SAMPLE = SEED_COMPLAINTS[0];
const APP_URL = 'http://localhost:3000';

test('React Email templates render valid HTML and plain text across all workflow stages', async () => {
  const studentSubmit = await renderEmailTemplate(
    ComplaintSubmittedStudentEmail({ complaint: SAMPLE, appUrl: APP_URL })
  );
  assert.match(studentSubmit.html, /Your problem has been successfully submitted/);
  assert.match(studentSubmit.html, new RegExp(SAMPLE.referenceCode));
  assert.match(studentSubmit.text, /Track Ticket Progress/);
  assert.doesNotMatch(studentSubmit.html, /undefined/);

  const adminSubmit = await renderEmailTemplate(
    ComplaintSubmittedAdminEmail({ complaint: SAMPLE, appUrl: APP_URL })
  );
  assert.match(adminSubmit.html, /New campus complaint requires triage/);
  assert.match(adminSubmit.html, /\/manage\?ref=/);

  const staffAssigned = await renderEmailTemplate(
    StaffAssignedEmail({
      complaint: SAMPLE,
      assignedByName: 'Dr. Mahmudul Hasan',
      adminNote: 'Please inspect Lab 302 HDMI port before 2 PM.',
      appUrl: APP_URL,
    })
  );
  assert.match(staffAssigned.html, /New maintenance ticket assigned to you/);
  assert.match(staffAssigned.html, /inspect Lab 302 HDMI port/);
  assert.match(staffAssigned.html, /\/assigned\?ref=/);
  assert.match(staffAssigned.html, new RegExp(SAMPLE.userEmail.replace('@', '@')));
  assert.ok(SAMPLE.userStudentId);
  assert.ok(SAMPLE.userStudentId && staffAssigned.html.includes(SAMPLE.userStudentId));
  assert.match(staffAssigned.html, /Next steps/i);

  const verifyEmail = await renderEmailTemplate(
    ComplaintStatusUpdatedEmail({
      complaint: SAMPLE,
      nextStatus: 'Awaiting Verification',
      actorName: 'Engr. Rafiqul Islam',
      comment: 'Replaced HDMI plate and tested projector.',
      audience: 'student',
      appUrl: APP_URL,
    })
  );
  assert.match(verifyEmail.html, /Please verify your resolved issue/);
  assert.match(verifyEmail.html, /Confirm or Reopen Ticket/);

  const reopenedEmail = await renderEmailTemplate(
    ComplaintStatusUpdatedEmail({
      complaint: SAMPLE,
      nextStatus: 'Reopened',
      actorName: 'Md. Torikul Islam',
      comment: 'Signal still drops when podium cable is touched.',
      audience: 'staff',
      appUrl: APP_URL,
    })
  );
  assert.match(reopenedEmail.html, /Student reopened ticket/);
  assert.match(reopenedEmail.html, /Signal still drops/);
});

test('Staff invite email renders branded shell with activation CTA', async () => {
  const invite = await renderEmailTemplate(
    StaffInviteEmail({
      member: {
        uid: 'pending-test',
        name: 'Test Technician',
        email: 'tech@rmu.edu.bd',
        department: 'Campus IT Support',
        specialty: ['IT'],
      },
      appUrl: APP_URL,
    })
  );
  assert.match(invite.html, /SMART CAMPUS IS/);
  assert.match(invite.html, /Activate your staff account/);
  assert.match(invite.html, /\/register\?email=tech%40rmu\.edu\.bd/);
  assert.match(invite.text, /tech@rmu\.edu\.bd/);
});
