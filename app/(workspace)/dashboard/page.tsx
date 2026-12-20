import React, { Suspense } from 'react';
import { RouteGuard } from '@/components/guards/RouteGuard';
import { DashboardView } from '@/components/campus/DashboardView';

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="h-96" role="status" aria-label="Loading page" />}>
      <RouteGuard
        mode="protected"
        allowedRoles={['student', 'staff', 'admin']}
        requiredPermission="dashboard:view"
      >
        <DashboardView />
      </RouteGuard>
    </Suspense>
  );
}
