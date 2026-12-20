import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiAuthError, toErrorResponse } from './verify';

test('generic DB failures return 503 without leaking SQL or params', async () => {
  const res = toErrorResponse(
    new Error(
      'Failed query: select "id" from "users" where "uid" = $1\nparams: U6dw0URFgGMu9KDayywBH1PPYMs,1'
    )
  );
  assert.equal(res.status, 503);
  const body = await res.json();
  assert.doesNotMatch(String(body.error), /Failed query|select|params:/i);
});

test('ApiAuthError keeps its status and message', async () => {
  const res = toErrorResponse(new ApiAuthError('Missing Bearer authentication token.', 401));
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.error, 'Missing Bearer authentication token.');
});
