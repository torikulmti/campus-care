import type {
  RoleAccessMatrixRow,
  UserProfile,
  UserRole,
} from './types';

export type Permission =
  | 'dashboard:view'
  | 'dashboard:view-campus-all'
  | 'complaint:create'
  | 'complaint:view-own'
  | 'complaint:view-assigned'
  | 'complaint:view-all'
  | 'complaint:update-assigned-status'
  | 'complaint:manage-all'
  | 'complaint:assign-staff'
  | 'complaint:export-csv'
  | 'analytics:view-matrix'
  | 'team:manage'
  | 'account:manage';

export type ProtectedRoutePath =
  | '/dashboard'
  | '/submit'
  | '/complaints'
  | '/assigned'
  | '/manage'
  | '/analytics'
  | '/team'
  | '/account';

export interface RoleMetadata {
  role: UserRole;
  label: string;
  shortLabel: string;
  portalTitle: string;
  summary: string;
  defaultRoute: ProtectedRoutePath;
}

export interface RoutePolicy {
  path: ProtectedRoutePath;
  label: string;
  allowedRoles: readonly UserRole[];
  requiredPermission: Permission;
  deniedTitle: string;
  deniedDescription: string;
}

export const ROLE_METADATA: Record<UserRole, RoleMetadata> = {
  student: {
    role: 'student',
    label: 'Student',
    shortLabel: 'Student Portal',
    portalTitle: 'Student Services',
    summary: 'Submit new campus issues with photos and track your own requests.',
    defaultRoute: '/dashboard',
  },
  staff: {
    role: 'staff',
    label: 'Campus Staff',
    shortLabel: 'Maintenance Staff',
    portalTitle: 'Technician Queue',
    summary:
      'Review assigned maintenance tickets, post progress notes, and mark repairs resolved.',
    defaultRoute: '/dashboard',
  },
  admin: {
    role: 'admin',
    label: 'Campus Admin',
    shortLabel: 'Administration',
    portalTitle: 'Campus Operations',
    summary:
      'Triage all campus complaints, assign department technicians, export reports, and monitor SLA matrices.',
    defaultRoute: '/dashboard',
  },
};

const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  student: [
    'dashboard:view',
    'complaint:create',
    'complaint:view-own',
    'account:manage',
  ],
  staff: [
    'dashboard:view',
    'complaint:view-assigned',
    'complaint:update-assigned-status',
    'account:manage',
  ],
  admin: [
    'dashboard:view',
    'dashboard:view-campus-all',
    'complaint:view-all',
    'complaint:update-assigned-status',
    'complaint:manage-all',
    'complaint:assign-staff',
    'complaint:export-csv',
    'analytics:view-matrix',
    'team:manage',
    'account:manage',
  ],
};

export const ROUTE_POLICIES: readonly RoutePolicy[] = [
  {
    path: '/dashboard',
    label: 'Dashboard',
    allowedRoles: ['student', 'staff', 'admin'],
    requiredPermission: 'dashboard:view',
    deniedTitle: 'Sign-In Required',
    deniedDescription: 'Sign in with a campus account to view your dashboard.',
  },
  {
    path: '/submit',
    label: 'Submit Complaint',
    allowedRoles: ['student'],
    requiredPermission: 'complaint:create',
    deniedTitle: 'Student Portal Only',
    deniedDescription:
      'Complaint submission is isolated to Student accounts. Switch to a Student account from the login screen to file a new request.',
  },
  {
    path: '/complaints',
    label: 'My Complaints',
    allowedRoles: ['student'],
    requiredPermission: 'complaint:view-own',
    deniedTitle: 'Student Portal Only',
    deniedDescription:
      'Personal complaint tracking belongs exclusively to Student accounts.',
  },
  {
    path: '/assigned',
    label: 'Assigned Queue',
    allowedRoles: ['staff'],
    requiredPermission: 'complaint:view-assigned',
    deniedTitle: 'Maintenance Staff Access Only',
    deniedDescription:
      'The assigned work queue is isolated to verified Campus Staff technicians.',
  },
  {
    path: '/manage',
    label: 'Manage Complaints',
    allowedRoles: ['admin'],
    requiredPermission: 'complaint:manage-all',
    deniedTitle: 'Administrator Access Required',
    deniedDescription:
      'Only authorized Campus Administrators can access the campus-wide complaint queue and assign staff.',
  },
  {
    path: '/analytics',
    label: 'Analytics & Matrix',
    allowedRoles: ['admin'],
    requiredPermission: 'analytics:view-matrix',
    deniedTitle: 'Administrator Access Required',
    deniedDescription:
      'Operational department matrices, technician workloads, and access audits are restricted to Campus Administrators.',
  },
  {
    path: '/team',
    label: 'Team & Access',
    allowedRoles: ['admin'],
    requiredPermission: 'team:manage',
    deniedTitle: 'Administrator Access Required',
    deniedDescription:
      'Team and access management is restricted to Campus Administrators.',
  },
  {
    path: '/account',
    label: 'Account & Profile',
    allowedRoles: ['student', 'staff', 'admin'],
    requiredPermission: 'account:manage',
    deniedTitle: 'Sign-In Required',
    deniedDescription: 'Sign in to view or update your campus profile.',
  },
];

export function hasPermission(
  user: Pick<UserProfile, 'role'> | null | undefined,
  permission: Permission
): boolean {
  if (!user) return false;
  return ROLE_PERMISSIONS[user.role].includes(permission);
}

export function getRoutePolicy(pathname: string): RoutePolicy | null {
  const normalized =
    pathname === '/' ? '/dashboard' : pathname.replace(/\/+$/, '');
  return (
    ROUTE_POLICIES.find(
      (policy) =>
        normalized === policy.path || normalized.startsWith(`${policy.path}/`)
    ) ?? null
  );
}

export function canAccessRoute(
  user: Pick<UserProfile, 'role'> | null | undefined,
  pathname: string
): { allowed: boolean; policy: RoutePolicy | null } {
  const policy = getRoutePolicy(pathname);
  if (!policy) {
    return { allowed: true, policy: null };
  }
  if (!user) {
    return { allowed: false, policy };
  }
  const allowed =
    policy.allowedRoles.includes(user.role) &&
    hasPermission(user, policy.requiredPermission);
  return { allowed, policy };
}

/**
 * Strictly returns ONLY the routes permitted for the active user's role.
 * Never leaks Admin or Staff links into Student navigation or vice versa.
 */
export function getNavPoliciesForRole(role: UserRole): RoutePolicy[] {
  return ROUTE_POLICIES.filter((policy) => policy.allowedRoles.includes(role));
}

export function getDefaultRouteForRole(role: UserRole): ProtectedRoutePath {
  return ROLE_METADATA[role].defaultRoute;
}

export function canUserAccessComplaint(
  complaint: { userId: string; assignedStaffUid?: string | null },
  user: Pick<UserProfile, 'uid' | 'role'>
): boolean {
  if (user.role === 'admin') return true;
  if (user.role === 'staff') return complaint.assignedStaffUid === user.uid;
  return complaint.userId === user.uid;
}

export function scopeComplaintsForUser<
  T extends { userId: string; assignedStaffUid?: string | null },
>(items: readonly T[], user: Pick<UserProfile, 'uid' | 'role'>): T[] {
  return items.filter((item) => canUserAccessComplaint(item, user));
}

export function sanitizeNextPath(nextPath: string | null | undefined): string {
  if (!nextPath || !nextPath.startsWith('/')) {
    return '/dashboard';
  }
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001F\\]/.test(nextPath)) {
    return '/dashboard';
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(nextPath);
  } catch {
    return '/dashboard';
  }
  if (
    decoded.startsWith('//') ||
    // eslint-disable-next-line no-control-regex
    /[\u0000-\u001F\\]/.test(decoded)
  ) {
    return '/dashboard';
  }
  const pathPart = nextPath.split(/[?#]/)[0];
  if (pathPart === '/login' || pathPart === '/register') {
    return '/dashboard';
  }
  if (!getRoutePolicy(pathPart)) {
    return '/dashboard';
  }
  return nextPath;
}

export type GuardDecision =
  | { status: 'loading' }
  | { status: 'allowed'; policy: RoutePolicy | null }
  | { status: 'redirect-login'; redirectTo: string }
  | { status: 'redirect-home'; redirectTo: string }
  | { status: 'forbidden'; policy: RoutePolicy };

export function evaluateRouteGuard(params: {
  mode: 'protected' | 'guest';
  authReady: boolean;
  user: Pick<UserProfile, 'role'> | null | undefined;
  pathname: string;
  allowedRoles?: readonly UserRole[];
  requiredPermission?: Permission;
  nextPath?: string | null;
  currentPath?: string;
}): GuardDecision {
  const {
    mode,
    authReady,
    user,
    pathname,
    allowedRoles,
    requiredPermission,
    nextPath,
    currentPath,
  } = params;

  if (!authReady) {
    return { status: 'loading' };
  }

  const policy = getRoutePolicy(pathname);

  if (mode === 'guest') {
    if (user) {
      const candidateNext = sanitizeNextPath(nextPath);
      const { allowed } = canAccessRoute(user, candidateNext);
      return {
        status: 'redirect-home',
        redirectTo: allowed ? candidateNext : getDefaultRouteForRole(user.role),
      };
    }
    return { status: 'allowed', policy: null };
  }

  if (!user) {
    const safeNext = sanitizeNextPath(currentPath ?? pathname);
    return {
      status: 'redirect-login',
      redirectTo: `/login?next=${encodeURIComponent(safeNext)}`,
    };
  }

  const effectiveAllowedRoles = allowedRoles ?? policy?.allowedRoles;
  const effectivePermission = requiredPermission ?? policy?.requiredPermission;

  const roleAllowed = effectiveAllowedRoles
    ? effectiveAllowedRoles.includes(user.role)
    : true;
  const permissionAllowed = effectivePermission
    ? hasPermission(user, effectivePermission)
    : true;

  if (!roleAllowed || !permissionAllowed) {
    return {
      status: 'forbidden',
      policy:
        policy ?? {
          path: '/dashboard',
          label: 'Restricted Area',
          allowedRoles: effectiveAllowedRoles ?? ['admin'],
          requiredPermission: effectivePermission ?? 'dashboard:view',
          deniedTitle: 'Access Restricted',
          deniedDescription:
            'Your current campus role does not have permission to view this page.',
        },
    };
  }

  return { status: 'allowed', policy };
}

export function getRoleAccessMatrix(): RoleAccessMatrixRow[] {
  return [
    {
      capability: 'Submit New Complaints & Upload Evidence',
      scope: 'Own student tickets only (/submit)',
      student: true,
      staff: false,
      admin: false,
    },
    {
      capability: 'View Own Submitted Complaints',
      scope: 'Strictly filtered by userId == uid (/complaints)',
      student: true,
      staff: false,
      admin: false,
    },
    {
      capability: 'View Assigned Maintenance Queue',
      scope: 'Strictly filtered by assignedStaffUid == uid (/assigned)',
      student: false,
      staff: true,
      admin: false,
    },
    {
      capability: 'Update Assigned Ticket Status & Notes',
      scope: 'Pending / In Progress -> Resolved (non-terminal)',
      student: false,
      staff: true,
      admin: true,
    },
    {
      capability: 'View All Campus Complaints & Assign Staff',
      scope: 'Full campus operations console (/manage)',
      student: false,
      staff: false,
      admin: true,
    },
    {
      capability: 'View Department SLA & Staff Workload Matrices',
      scope: 'Operational analytics & CSV export (/analytics)',
      student: false,
      staff: false,
      admin: true,
    },
  ];
}
