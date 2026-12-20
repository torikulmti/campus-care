import React, { Suspense } from 'react';
import { RouteGuard } from '@/components/guards/RouteGuard';
import { AdminMatrixView } from '@/components/campus/analytics/AdminMatrixView';

export default function AnalyticsMatrixPage() {
  return (
    <Suspense fallback={<div className="h-96" role="status" aria-label="Loading page" />}>
      <RouteGuard
        mode="protected"
        allowedRoles={['admin']}
        requiredPermission="analytics:view-matrix"
      >
        <AdminMatrixView />
      </RouteGuard>
    </Suspense>
  );
}
