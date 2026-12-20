import React, { Suspense } from 'react';
import { RouteGuard } from '@/components/guards/RouteGuard';
import { WorkspaceShell } from '@/components/campus/layout/WorkspaceShell';

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <RouteGuard mode="protected">
        <WorkspaceShell>{children}</WorkspaceShell>
      </RouteGuard>
    </Suspense>
  );
}
