import React, { Suspense } from 'react';
import { RouteGuard } from '@/components/guards/RouteGuard';
import { SubmitComplaintView } from '@/components/campus/SubmitComplaintView';

export default function SubmitComplaintPage() {
  return (
    <Suspense fallback={<div className="h-96" role="status" aria-label="Loading page" />}>
      <RouteGuard
        mode="protected"
        allowedRoles={['student']}
        requiredPermission="complaint:create"
      >
        <SubmitComplaintView />
      </RouteGuard>
    </Suspense>
  );
}
