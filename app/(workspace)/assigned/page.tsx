import React, { Suspense } from 'react';
import { RouteGuard } from '@/components/guards/RouteGuard';
import { ManageComplaintsView } from '@/components/campus/ManageComplaintsView';

export default function AssignedQueuePage() {
  return (
    <Suspense fallback={<div className="h-96" role="status" aria-label="Loading page" />}>
      <RouteGuard
        mode="protected"
        allowedRoles={['staff']}
        requiredPermission="complaint:view-assigned"
      >
        <ManageComplaintsView mode="staff" />
      </RouteGuard>
    </Suspense>
  );
}
