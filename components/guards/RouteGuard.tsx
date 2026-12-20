'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, LogOut, ShieldAlert } from 'lucide-react';
import {
  evaluateRouteGuard,
  getDefaultRouteForRole,
  ROLE_METADATA,
  type Permission,
} from '@/lib/domain/rbac';
import type { UserRole } from '@/lib/domain/types';
import { useCampusData } from '@/lib/providers/CampusDataProvider';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

interface RouteGuardProps {
  mode: 'protected' | 'guest';
  allowedRoles?: readonly UserRole[];
  requiredPermission?: Permission;
  children: React.ReactNode;
}

function GuardLoadingView() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 py-10">
      <div className="space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-64" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}

export function RouteGuard({
  mode,
  allowedRoles,
  requiredPermission,
  children,
}: RouteGuardProps) {
  const pathname = usePathname() || '/dashboard';
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, authReady, signOut, signingOut } = useCampusData();

  const nextParam = searchParams?.get('next') ?? null;

  const currentPath = searchParams?.toString()
    ? `${pathname}?${searchParams.toString()}`
    : pathname;

  const decision = evaluateRouteGuard({
    mode,
    authReady,
    user,
    pathname,
    currentPath,
    allowedRoles,
    requiredPermission,
    nextPath: nextParam,
  });

  useEffect(() => {
    if (decision.status === 'redirect-login') {
      router.replace(signingOut ? '/login' : decision.redirectTo);
    } else if (decision.status === 'redirect-home') {
      router.replace(decision.redirectTo);
    }
  }, [decision, router, signingOut]);

  if (
    decision.status === 'loading' ||
    decision.status === 'redirect-login' ||
    decision.status === 'redirect-home'
  ) {
    return <GuardLoadingView />;
  }

  if (decision.status === 'forbidden') {
    const roleMeta = user ? ROLE_METADATA[user.role] : null;
    const homeHref = user ? getDefaultRouteForRole(user.role) : '/login';

    return (
      <section
        aria-labelledby="forbidden-heading"
        className="mx-auto my-12 max-w-xl rounded-2xl border border-border bg-surface p-8"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-danger/10 text-danger">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-danger">
              403 · Access Restricted
            </p>
            <h1
              id="forbidden-heading"
              className="text-xl font-semibold tracking-tight text-foreground"
            >
              {decision.policy.deniedTitle}
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {decision.policy.deniedDescription}
            </p>
            {roleMeta && (
              <p className="pt-1 text-xs text-muted-foreground">
                Signed in as{' '}
                <span className="font-medium text-foreground">
                  {roleMeta.label}
                </span>
                . Each campus portal is strictly isolated by role.
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border pt-5">
          <Button asChild>
            <Link href={homeHref}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Return to Dashboard
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              try {
                await signOut();
              } catch {
                toast.error('Sign-out failed. Please try again.');
              }
            }}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out to Switch Account
          </Button>
        </div>
      </section>
    );
  }

  return <>{children}</>;
}
