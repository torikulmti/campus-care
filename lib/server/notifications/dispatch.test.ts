import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildStaffInviteEmail,
  resolveInternalNoteAudiences,
} from './dispatch';

test('internal note without assignment change notifies staff and admin, never student', () => {
  assert.deepEqual(
    resolveInternalNoteAudiences({
      isInternal: true,
      staffAssignedChanged: false,
    }),
    ['staff', 'admin']
  );
});

test('staff invite email carries a register link prefilled with the exact provisioned email', async () => {
  const invite = await buildStaffInviteEmail(
    {
      uid: 'pending-test',
      name: 'Test Technician',
      email: 'tech@rmu.edu.bd',
      department: 'Campus IT Support',
      specialty: ['IT'],
    },
    'http://localhost:3000'
  );
  assert.equal(invite.to, 'tech@rmu.edu.bd');
  assert.match(invite.subject, /staff portal|invited/i);
  assert.match(
    invite.html,
    /\/register\?email=tech%40rmu\.edu\.bd/
  );
  assert.match(invite.text, /\/register\?email=tech%40rmu\.edu\.bd/);
  assert.match(invite.html, /SMART CAMPUS IS/);
  assert.match(invite.html, /Activate Staff Account/);
});

test('staff invite escapes HTML in technician-controlled fields', async () => {
  const invite = await buildStaffInviteEmail(
    {
      uid: 'pending-test',
      name: '<script>alert(1)</script>',
      email: 'tech@rmu.edu.bd',
      department: '<b>IT</b>',
      specialty: ['IT'],
    },
    'http://localhost:3000'
  );
  assert.doesNotMatch(invite.html, /<script>/);
  assert.doesNotMatch(invite.html, /<b>IT<\/b>/);
});

test('public notes and assignment changes are not internal-note broadcasts', () => {
  assert.deepEqual(
    resolveInternalNoteAudiences({
      isInternal: false,
      staffAssignedChanged: false,
    }),
    []
  );
  assert.deepEqual(
    resolveInternalNoteAudiences({
      isInternal: true,
      staffAssignedChanged: true,
    }),
    []
  );
});
