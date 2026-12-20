import React, { Suspense } from 'react';
import { RouteGuard } from '@/components/guards/RouteGuard';
import { TeamAccessView } from '@/components/campus/TeamAccessView';

export default function TeamAccessPage() {
  return (
    <Suspense fallback={<div className="h-96" role="status" aria-label="Loading page" />}>
      <RouteGuard
        mode="protected"
        allowedRoles={['admin']}
        requiredPermission="team:manage"
      >
        <TeamAccessView />
      </RouteGuard>
    </Suspense>
  );
}
