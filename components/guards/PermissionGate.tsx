'use client';

import React from 'react';
import type { Permission } from '@/lib/domain/rbac';
import type { UserRole } from '@/lib/domain/types';
import { useCampusData } from '@/lib/providers/CampusDataProvider';

interface PermissionGateProps {
  permission?: Permission;
  allowedRoles?: readonly UserRole[];
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export function PermissionGate({
  permission,
  allowedRoles,
  fallback = null,
  children,
}: PermissionGateProps) {
  const { user, can } = useCampusData();

  if (!user) return <>{fallback}</>;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <>{fallback}</>;
  }
  if (permission && !can(permission)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
