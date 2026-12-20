import assert from 'node:assert/strict';
import test from 'node:test';
import { getPostgresErrorCode, isUniqueViolation } from './errors';

test('finds pg code on error.cause (DrizzleQueryError wrapping)', () => {
  const wrapped = new Error('Failed query: insert into "complaints"...');
  (wrapped as Error & { cause?: unknown }).cause = { code: '23505' };
  assert.equal(getPostgresErrorCode(wrapped), '23505');
  assert.equal(isUniqueViolation(wrapped), true);
});

test('finds pg code on the error itself and returns undefined otherwise', () => {
  const direct = Object.assign(new Error('dup'), { code: '23505' });
  assert.equal(isUniqueViolation(direct), true);
  assert.equal(getPostgresErrorCode(new Error('boom')), undefined);
  assert.equal(isUniqueViolation(new Error('boom')), false);
  assert.equal(getPostgresErrorCode(null), undefined);
  assert.equal(getPostgresErrorCode('23505'), undefined);
});
