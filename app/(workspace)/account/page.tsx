import React, { Suspense } from 'react';
import { RouteGuard } from '@/components/guards/RouteGuard';
import { AccountView } from '@/components/campus/AccountView';

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="h-96" role="status" aria-label="Loading page" />}>
      <RouteGuard
        mode="protected"
        allowedRoles={['student', 'staff', 'admin']}
        requiredPermission="account:manage"
      >
        <AccountView />
      </RouteGuard>
    </Suspense>
  );
}
