import React, { Suspense } from 'react';
import { RouteGuard } from '@/components/guards/RouteGuard';
import { ManageComplaintsView } from '@/components/campus/ManageComplaintsView';

export default function StudentComplaintsPage() {
  return (
    <Suspense fallback={<div className="h-96" role="status" aria-label="Loading page" />}>
      <RouteGuard
        mode="protected"
        allowedRoles={['student']}
        requiredPermission="complaint:view-own"
      >
        <ManageComplaintsView mode="student" />
      </RouteGuard>
    </Suspense>
  );
}
