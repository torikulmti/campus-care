import assert from 'node:assert/strict';
import test from 'node:test';
import { getServerEnv, resetServerEnvCacheForTests } from './env';

test('getServerEnv parses comma-separated admin emails and SMTP defaults', () => {
  const originalDb = process.env.DATABASE_URL;
  const originalProj = process.env.FIREBASE_PROJECT_ID;
  const originalAdmins = process.env.ADMIN_BOOTSTRAP_EMAILS;

  try {
    resetServerEnvCacheForTests();
    process.env.DATABASE_URL = 'postgresql://campus:campus123@localhost:5432/smart_campus';
    process.env.FIREBASE_PROJECT_ID = 'test-firebase-project';
    process.env.ADMIN_BOOTSTRAP_EMAILS = ' AdminOne@Gmail.com , admin2@rmu.edu.bd ';

    const env = getServerEnv();
    assert.deepEqual(env.adminBootstrapEmails, [
      'adminone@gmail.com',
      'admin2@rmu.edu.bd',
    ]);
    assert.equal(env.smtp.port, 587);
  } finally {
    resetServerEnvCacheForTests();
    process.env.DATABASE_URL = originalDb;
    process.env.FIREBASE_PROJECT_ID = originalProj;
    process.env.ADMIN_BOOTSTRAP_EMAILS = originalAdmins;
  }
});

test('getServerEnv throws clear error when DATABASE_URL is missing', () => {
  const originalDb = process.env.DATABASE_URL;
  try {
    resetServerEnvCacheForTests();
    process.env.DATABASE_URL = '';
    assert.throws(() => getServerEnv(), /DATABASE_URL/);
  } finally {
    resetServerEnvCacheForTests();
    process.env.DATABASE_URL = originalDb;
  }
});
