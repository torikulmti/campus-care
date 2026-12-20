import assert from 'node:assert/strict';
import test from 'node:test';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { users } from '@/db/schema';
import {
  provisionStaffRecord,
  setUserActiveRecord,
  syncSessionUser,
  updateUserRoleRecord,
} from './user.repository';

test('concurrent first syncs for the same Firebase user create exactly one row', async () => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.campusPgPool = undefined;
  g.campusDrizzleDb = undefined;

  const uid = `test-race-${Date.now()}`;
  const email = `${uid}@rmu.edu.bd`;
  const claims = { uid, email, emailVerified: true, name: 'Race Tester' };
  const db = getDb();

  try {
    const [a, b] = await Promise.all([
      syncSessionUser(claims),
      syncSessionUser(claims),
    ]);
    assert.equal(a.uid, uid);
    assert.equal(b.uid, uid);

    const rows = await db.select().from(users).where(eq(users.uid, uid));
    assert.equal(rows.length, 1);
  } finally {
    await db.delete(users).where(eq(users.uid, uid));
  }
});

test('admin role management: promote, self-demote and bootstrap guards, staff deactivation', async () => {
  const db = getDb();
  const ts = Date.now();
  const actorUid = `test-root-${ts}`;
  const actor = {
    uid: actorUid,
    name: 'Root Admin',
    email: `root.${ts}@rmu.edu.bd`,
    role: 'admin' as const,
    createdAt: new Date().toISOString(),
  };
  const promoteeUid = `test-promotee-${ts}`;
  const promoteeEmail = `promotee.${ts}@rmu.edu.bd`;
  const staffEmail = `staff.${ts}@rmu.edu.bd`;
  const bootstrapEmail = (process.env.ADMIN_BOOTSTRAP_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)[0];
  const bootstrapUid = `test-bootstrap-${ts}`;

  try {
    const student = await syncSessionUser({
      uid: promoteeUid,
      email: promoteeEmail,
      emailVerified: true,
      name: 'Promotee',
    });
    assert.equal(student.role, 'student');

    const promoted = await updateUserRoleRecord(actor, promoteeUid, 'admin');
    assert.equal(promoted.role, 'admin');

    await assert.rejects(
      () =>
        updateUserRoleRecord(
          { ...actor, uid: promoteeUid },
          promoteeUid,
          'student'
        ),
      /yourself/i
    );

    assert.ok(bootstrapEmail);
    const boot = await syncSessionUser({
      uid: bootstrapUid,
      email: bootstrapEmail,
      emailVerified: true,
      name: 'Bootstrap',
    });
    assert.equal(boot.role, 'admin');
    await assert.rejects(
      () => updateUserRoleRecord(actor, bootstrapUid, 'student'),
      /bootstrap/i
    );

    const member = await provisionStaffRecord({
      name: 'Guard Staff',
      email: staffEmail,
      department: 'IT',
      specialty: ['IT'],
    });
    await setUserActiveRecord(actor, member.uid, false);
    await assert.rejects(
      () =>
        syncSessionUser({
          uid: `test-staff-${ts}`,
          email: staffEmail,
          emailVerified: true,
          name: 'Guard Staff',
        }),
      /deactivated/i
    );
    await setUserActiveRecord(actor, member.uid, true);
    const staff = await syncSessionUser({
      uid: `test-staff-${ts}`,
      email: staffEmail,
      emailVerified: true,
      name: 'Guard Staff',
    });
    assert.equal(staff.role, 'staff');
  } finally {
    await db.delete(users).where(eq(users.uid, promoteeUid));
    await db.delete(users).where(eq(users.uid, bootstrapUid));
    await db.delete(users).where(eq(users.uid, `test-staff-${ts}`));
    await db.delete(users).where(eq(users.email, staffEmail));
  }
});

test('unverified email cannot claim a pending staff row; provision cannot demote an admin', async () => {
  const db = getDb();
  const ts = Date.now();
  const actorUid = `test-root2-${ts}`;
  const actor = {
    uid: actorUid,
    name: 'Root Admin',
    email: `root2.${ts}@rmu.edu.bd`,
    role: 'admin' as const,
    createdAt: new Date().toISOString(),
  };
  const staffEmail = `claim.${ts}@rmu.edu.bd`;
  const bossUid = `test-boss-${ts}`;
  const bossEmail = `boss.${ts}@rmu.edu.bd`;

  try {
    const member = await provisionStaffRecord({
      name: 'Claim Staff',
      email: staffEmail,
      department: 'IT',
      specialty: ['IT'],
    });
    await assert.rejects(
      () =>
        syncSessionUser({
          uid: `test-claim-${ts}`,
          email: staffEmail,
          emailVerified: false,
          name: 'Attacker',
        }),
      /verify/i
    );
    const claimed = await syncSessionUser({
      uid: `test-claim-${ts}`,
      email: staffEmail,
      emailVerified: true,
      name: 'Claim Staff',
    });
    assert.equal(claimed.role, 'staff');
    assert.equal(claimed.uid, `test-claim-${ts}`);
    assert.ok(member.uid.startsWith('pending-'));

    await syncSessionUser({
      uid: bossUid,
      email: bossEmail,
      emailVerified: true,
      name: 'Boss',
    });
    await updateUserRoleRecord(actor, bossUid, 'admin');
    await assert.rejects(
      () =>
        provisionStaffRecord({
          name: 'Boss',
          email: bossEmail,
          department: 'IT',
          specialty: ['IT'],
        }),
      /administrator/i
    );
  } finally {
    await db.delete(users).where(eq(users.uid, `test-claim-${ts}`));
    await db.delete(users).where(eq(users.uid, bossUid));
    await db.delete(users).where(eq(users.email, staffEmail));
  }
});
