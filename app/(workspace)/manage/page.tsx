import React, { Suspense } from 'react';
import { RouteGuard } from '@/components/guards/RouteGuard';
import { ManageComplaintsView } from '@/components/campus/ManageComplaintsView';

export default function AdminManagePage() {
  return (
    <Suspense fallback={<div className="h-96" role="status" aria-label="Loading page" />}>
      <RouteGuard
        mode="protected"
        allowedRoles={['admin']}
        requiredPermission="complaint:manage-all"
      >
        <ManageComplaintsView mode="admin" />
      </RouteGuard>
    </Suspense>
  );
}
