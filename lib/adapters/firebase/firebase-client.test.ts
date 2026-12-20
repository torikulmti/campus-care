import assert from 'node:assert/strict';
import test from 'node:test';
import { mapFirebaseAuthError } from './firebase-client';

test('operation-not-allowed maps to a friendly provider-disabled message, not raw Firebase text', () => {
  const err = mapFirebaseAuthError({
    code: 'auth/operation-not-allowed',
    message: 'Firebase: Error (auth/operation-not-allowed).',
  });
  assert.match(err.message, /not enabled/i);
  assert.doesNotMatch(err.message, /Firebase: Error/);
});
