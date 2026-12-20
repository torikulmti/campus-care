'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ClipboardCheck, FilePlus2, Menu, ShieldCheck } from 'lucide-react';
import { getRoutePolicy, ROLE_METADATA } from '@/lib/domain/rbac';
import { useCampusData } from '@/lib/providers/CampusDataProvider';
import { PermissionGate } from '@/components/guards/PermissionGate';
import { ThemeToggle } from '@/components/campus/ThemeToggle';
import { Button } from '@/components/ui/button';

interface WorkspaceHeaderProps {
  onOpenMobileNav: () => void;
}

export function WorkspaceHeader({ onOpenMobileNav }: WorkspaceHeaderProps) {
  const pathname = usePathname() || '/dashboard';
  const { user } = useCampusData();
  const activePolicy = getRoutePolicy(pathname);
  const roleMeta = user ? ROLE_METADATA[user.role] : null;

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface/95 px-3.5 backdrop-blur sm:h-16 sm:gap-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </Button>

        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-muted-foreground">
            Rabindra Maitree University{roleMeta ? ` · ${roleMeta.label}` : ''}
          </p>
          <p className="truncate text-sm font-semibold text-foreground">
            {activePolicy?.label ?? 'Workspace'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <ThemeToggle />

        {pathname !== '/submit' && (
          <PermissionGate permission="complaint:create">
            <Button asChild size="sm">
              <Link href="/submit">
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Submit Complaint</span>
                <span className="sm:hidden">New</span>
              </Link>
            </Button>
          </PermissionGate>
        )}

        {pathname !== '/assigned' && (
          <PermissionGate allowedRoles={['staff']}>
            <Button asChild size="sm">
              <Link href="/assigned">
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Assigned Queue</span>
                <span className="sm:hidden">Queue</span>
              </Link>
            </Button>
          </PermissionGate>
        )}

        {pathname !== '/manage' && (
          <PermissionGate allowedRoles={['admin']}>
            <Button asChild size="sm">
              <Link href="/manage">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Manage Queue</span>
                <span className="sm:hidden">Manage</span>
              </Link>
            </Button>
          </PermissionGate>
        )}
      </div>
    </header>
  );
}
