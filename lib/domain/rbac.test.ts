import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessRoute,
  evaluateRouteGuard,
  getNavPoliciesForRole,
  getRoleAccessMatrix,
  hasPermission,
  sanitizeNextPath,
} from './rbac';

const STUDENT = { role: 'student' as const };
const STAFF = { role: 'staff' as const };
const ADMIN = { role: 'admin' as const };

test('Strict 3-role sidebar isolation: Student NEVER sees Admin or Staff routes', () => {
  const studentPaths = getNavPoliciesForRole('student').map((p) => p.path);
  assert.deepEqual(studentPaths, [
    '/dashboard',
    '/submit',
    '/complaints',
    '/account',
  ]);
  assert.ok(!studentPaths.includes('/manage'));
  assert.ok(!studentPaths.includes('/assigned'));
  assert.ok(!studentPaths.includes('/analytics'));
});

test('Strict 3-role sidebar isolation: Staff ONLY sees Staff routes', () => {
  const staffPaths = getNavPoliciesForRole('staff').map((p) => p.path);
  assert.deepEqual(staffPaths, ['/dashboard', '/assigned', '/account']);
  assert.ok(!staffPaths.includes('/submit'));
  assert.ok(!staffPaths.includes('/complaints'));
  assert.ok(!staffPaths.includes('/manage'));
  assert.ok(!staffPaths.includes('/analytics'));
});

test('Strict 3-role sidebar isolation: Admin ONLY sees Admin routes', () => {
  const adminPaths = getNavPoliciesForRole('admin').map((p) => p.path);
  assert.deepEqual(adminPaths, [
    '/dashboard',
    '/manage',
    '/analytics',
    '/team',
    '/account',
  ]);
  assert.ok(!adminPaths.includes('/submit'));
  assert.ok(!adminPaths.includes('/complaints'));
  assert.ok(!adminPaths.includes('/assigned'));
});

test('Route guard stays in loading (never redirects) while auth is not ready', () => {
  const decision = evaluateRouteGuard({
    mode: 'protected',
    authReady: false,
    user: null,
    pathname: '/complaints',
  });
  assert.equal(decision.status, 'loading');
});

test('Route guard redirects unauthenticated users to /login with safe next param', () => {
  const decision = evaluateRouteGuard({
    mode: 'protected',
    authReady: true,
    user: null,
    pathname: '/manage',
  });
  assert.equal(decision.status, 'redirect-login');
  assert.equal(decision.redirectTo, '/login?next=%2Fmanage');
});

test('Route guard returns 403 forbidden for cross-role navigation attempts', () => {
  const studentToManage = evaluateRouteGuard({
    mode: 'protected',
    authReady: true,
    user: STUDENT,
    pathname: '/manage',
  });
  assert.equal(studentToManage.status, 'forbidden');

  const studentToAssigned = evaluateRouteGuard({
    mode: 'protected',
    authReady: true,
    user: STUDENT,
    pathname: '/assigned',
  });
  assert.equal(studentToAssigned.status, 'forbidden');

  const staffToSubmit = evaluateRouteGuard({
    mode: 'protected',
    authReady: true,
    user: STAFF,
    pathname: '/submit',
  });
  assert.equal(staffToSubmit.status, 'forbidden');

  const staffToAnalytics = evaluateRouteGuard({
    mode: 'protected',
    authReady: true,
    user: STAFF,
    pathname: '/analytics',
  });
  assert.equal(staffToAnalytics.status, 'forbidden');

  const adminToSubmit = evaluateRouteGuard({
    mode: 'protected',
    authReady: true,
    user: ADMIN,
    pathname: '/submit',
  });
  assert.equal(adminToSubmit.status, 'forbidden');
});

test('Guest guard redirects authenticated users safely and blocks cross-role ?next= hijack', () => {
  const decision = evaluateRouteGuard({
    mode: 'guest',
    authReady: true,
    user: STUDENT,
    pathname: '/login',
    nextPath: '/manage',
  });
  assert.equal(decision.status, 'redirect-home');
  assert.equal(decision.redirectTo, '/dashboard');
});

test('sanitizeNextPath prevents open redirect attacks', () => {
  assert.equal(sanitizeNextPath('https://evil.example'), '/dashboard');
  assert.equal(sanitizeNextPath('//evil.example'), '/dashboard');
  assert.equal(sanitizeNextPath('/login'), '/dashboard');
  assert.equal(sanitizeNextPath('/register'), '/dashboard');
  assert.equal(sanitizeNextPath('/assigned'), '/assigned');
});

test('Team & Access route is admin-only in guard and navigation', () => {
  assert.equal(canAccessRoute(ADMIN, '/team').allowed, true);
  assert.equal(canAccessRoute(STAFF, '/team').allowed, false);
  assert.equal(canAccessRoute(STUDENT, '/team').allowed, false);

  const adminPaths = getNavPoliciesForRole('admin').map((p) => p.path);
  const studentPaths = getNavPoliciesForRole('student').map((p) => p.path);
  const staffPaths = getNavPoliciesForRole('staff').map((p) => p.path);
  assert.ok(adminPaths.includes('/team'));
  assert.ok(!studentPaths.includes('/team'));
  assert.ok(!staffPaths.includes('/team'));

  assert.equal(hasPermission(ADMIN, 'team:manage'), true);
  assert.equal(hasPermission(STAFF, 'team:manage'), false);
});

test('sanitizeNextPath rejects encoded/backslash leaders and non-route paths', () => {
  assert.equal(sanitizeNextPath('/\\evil.example'), '/dashboard');
  assert.equal(sanitizeNextPath('/%2fevil.example'), '/dashboard');
  assert.equal(sanitizeNextPath('/%5cevil.example'), '/dashboard');
  assert.equal(sanitizeNextPath('/api/complaints'), '/dashboard');
  assert.equal(sanitizeNextPath('/complaints\n'), '/dashboard');
  assert.equal(
    sanitizeNextPath('/complaints?ref=RMU-2026-1041'),
    '/complaints?ref=RMU-2026-1041'
  );
  assert.equal(sanitizeNextPath('/team?x=1'), '/team?x=1');
});

test('Permission checks & access matrix match role boundaries', () => {
  assert.equal(hasPermission(STUDENT, 'complaint:create'), true);
  assert.equal(hasPermission(STUDENT, 'complaint:assign-staff'), false);
  assert.equal(hasPermission(STAFF, 'complaint:update-assigned-status'), true);
  assert.equal(hasPermission(STAFF, 'complaint:manage-all'), false);
  assert.equal(hasPermission(ADMIN, 'analytics:view-matrix'), true);
  assert.equal(canAccessRoute(STAFF, '/assigned').allowed, true);
  assert.equal(canAccessRoute(ADMIN, '/analytics').allowed, true);

  const matrix = getRoleAccessMatrix();
  assert.ok(matrix.length >= 6);
});
