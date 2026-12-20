import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_STUDENT_USER } from './seed-data';

test('demo student follows RMU ID-card format (not a random placeholder)', () => {
  assert.match(DEMO_STUDENT_USER.name, /^Md\. /);
  assert.match(
    DEMO_STUDENT_USER.studentId ?? '',
    /^\d{16}-\(CT\)$/
  );
  assert.notEqual(DEMO_STUDENT_USER.name, 'Nadia Rahman');
  assert.notEqual(DEMO_STUDENT_USER.email, 'nadia.rahman@rmu.edu.bd');
});
