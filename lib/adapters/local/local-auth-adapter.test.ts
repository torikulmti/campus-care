import assert from 'node:assert/strict';
import test from 'node:test';
import { createLocalAuthAdapter } from './local-auth-adapter';

test('directory staff (not just the primary demo staff) can sign in with campus credentials', async () => {
  const auth = createLocalAuthAdapter();
  const signInWithCredentials = auth.signInWithCredentials;
  assert.ok(signInWithCredentials);
  const profile = await signInWithCredentials({
    email: 'farhana.akter@rmu.edu.bd',
    password: 'campus1234',
  });
  assert.equal(profile.uid, 'demo-staff-rmu-02');
  assert.equal(profile.role, 'staff');
});
