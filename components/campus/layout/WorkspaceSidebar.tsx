'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { toast } from 'sonner';
import {
  BarChart3,
  Building2,
  ClipboardCheck,
  FilePlus2,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  UserCircle2,
  Users,
} from 'lucide-react';
import {
  getNavPoliciesForRole,
  ROLE_METADATA,
  type ProtectedRoutePath,
} from '@/lib/domain/rbac';
import { useCampusData } from '@/lib/providers/CampusDataProvider';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const NAV_ICONS: Record<
  ProtectedRoutePath,
  React.ComponentType<{ className?: string }>
> = {
  '/dashboard': LayoutDashboard,
  '/submit': FilePlus2,
  '/complaints': FolderKanban,
  '/assigned': ClipboardCheck,
  '/manage': ShieldCheck,
  '/analytics': BarChart3,
  '/team': Users,
  '/account': UserCircle2,
};

interface WorkspaceSidebarProps {
  onNavigate?: () => void;
}

export function WorkspaceSidebar({ onNavigate }: WorkspaceSidebarProps) {
  const pathname = usePathname() || '/dashboard';
  const { user, signOut } = useCampusData();

  if (!user) return null;

  const navItems = getNavPoliciesForRole(user.role);
  const roleMeta = ROLE_METADATA[user.role];

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      toast.error('Sign-out failed. Please try again.');
      return;
    }
    onNavigate?.();
  };

  return (
    <div className="flex h-full flex-col justify-between bg-surface">
      <div className="space-y-6 p-5">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-foreground">
            <Building2 className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-foreground">
              Smart Campus IS
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {roleMeta.portalTitle}
            </p>
          </div>
        </Link>

        <nav aria-label={`${roleMeta.label} navigation`} className="space-y-1">
          <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {roleMeta.shortLabel}
          </p>
          {navItems.map((item) => {
            const Icon = NAV_ICONS[item.path];
            const isActive =
              pathname === item.path || pathname.startsWith(`${item.path}/`);

            return (
              <Link
                key={item.path}
                href={item.path}
                onClick={onNavigate}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-brand-soft/45 text-foreground'
                    : 'text-muted-foreground hover:bg-surface-muted hover:text-foreground'
                )}
              >
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive ? 'text-brand' : 'text-muted-foreground'
                  )}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border p-4">
        <div className="mb-3 flex items-center gap-3 px-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-semibold text-foreground">
            {user.name
              .split(' ')
              .slice(0, 2)
              .map((part) => part[0]?.toUpperCase() ?? '')
              .join('')}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">
              {user.name}
            </p>
            <p className="text-xs break-all text-muted-foreground">
              {roleMeta.label}
              {user.studentId ? ` · ${user.studentId}` : ''}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleSignOut}
          className="w-full justify-center"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Sign Out
        </Button>
      </div>
    </div>
  );
}
