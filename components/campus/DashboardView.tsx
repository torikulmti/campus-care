'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  BarChart3,
  RefreshCw,
} from 'lucide-react';
import {
  computeCategoryBreakdown,
  computeDashboardMetrics,
  extractRecentActivity,
} from '@/lib/domain/complaints';
import { ROLE_METADATA } from '@/lib/domain/rbac';
import { useCampusData } from '@/lib/providers/CampusDataProvider';
import { CategoryDonutChart } from '@/components/campus/CategoryDonutChart';
import { ComplaintDetailDrawer } from '@/components/campus/drawer/ComplaintDetailDrawer';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { KpiStrip } from './dashboard/KpiStrip';
import { RecentActivityList } from './dashboard/RecentActivityList';
import { RecentComplaintsTable } from './dashboard/RecentComplaintsTable';

export function DashboardView() {
  const router = useRouter();
  const { user, complaints, loadingComplaints, dataError, retryLoad } =
    useCampusData();

  const handleSelectCategory = (category: string) => {
    if (!user) return;
    const target =
      user.role === 'admin'
        ? '/manage'
        : user.role === 'staff'
          ? '/assigned'
          : '/complaints';
    router.push(`${target}?category=${encodeURIComponent(category)}`);
  };
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileFeedTab, setMobileFeedTab] = useState<'tickets' | 'activity'>(
    'tickets'
  );

  const metrics = useMemo(
    () => computeDashboardMetrics(complaints),
    [complaints]
  );
  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(complaints),
    [complaints]
  );
  const recentActivity = useMemo(
    () => extractRecentActivity(complaints, 5),
    [complaints]
  );

  const selectedComplaint = useMemo(
    () => complaints.find((item) => item.id === selectedId) ?? null,
    [complaints, selectedId]
  );

  if (!user) return null;

  const roleMeta = ROLE_METADATA[user.role];

  const subtitle =
    user.role === 'student'
      ? 'Track your personal campus service requests and report new facility or IT issues.'
      : user.role === 'staff'
        ? 'View only the maintenance tickets assigned to you and record field repair updates.'
        : 'Monitor campus-wide service demand, dispatch technicians, and audit department resolution rates.';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">
            {roleMeta.shortLabel}
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Welcome back, {user.name.replace(/^(Md\.|Mohd\.|Dr\.|Engr\.|Prof\.)\s+/i, '').split(/\s+/)[0]}
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">{subtitle}</p>
        </div>

        {user.role === 'admin' && (
          <Button asChild variant="outline">
            <Link href="/analytics">
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              Analytics &amp; Matrix
            </Link>
          </Button>
        )}
      </div>

      {dataError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{dataError}</span>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={retryLoad}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      )}

      {loadingComplaints ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
          </div>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : (
        <>
          <KpiStrip metrics={metrics} role={user.role} />

          {/* Mobile-First Segmented Feed + Compact Chart */}
          <div className="space-y-4 lg:hidden">
            <CategoryDonutChart
              items={categoryBreakdown}
              total={metrics.total}
              onSelectCategory={handleSelectCategory}
            />

            <div
              role="group"
              aria-label="Dashboard feed view"
              className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface-muted/60 p-1"
            >
              <button
                type="button"
                aria-pressed={mobileFeedTab === 'tickets'}
                onClick={() => setMobileFeedTab('tickets')}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  mobileFeedTab === 'tickets'
                    ? 'bg-surface text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Recent Tickets ({Math.min(complaints.length, 6)})
              </button>
              <button
                type="button"
                aria-pressed={mobileFeedTab === 'activity'}
                onClick={() => setMobileFeedTab('activity')}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  mobileFeedTab === 'activity'
                    ? 'bg-surface text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Recently Updated ({recentActivity.length})
              </button>
            </div>

            {mobileFeedTab === 'tickets' ? (
              <RecentComplaintsTable
                complaints={complaints}
                role={user.role}
                onSelect={(item) => setSelectedId(item.id)}
              />
            ) : (
              <RecentActivityList
                items={recentActivity}
                onSelectId={(id) => setSelectedId(id)}
              />
            )}
          </div>

          {/* Desktop Split Workspace */}
          <div className="hidden gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_320px]">
            <RecentComplaintsTable
              complaints={complaints}
              role={user.role}
              onSelect={(item) => setSelectedId(item.id)}
            />

            <div className="space-y-6">
              <CategoryDonutChart
                items={categoryBreakdown}
                total={metrics.total}
                onSelectCategory={handleSelectCategory}
              />
              <RecentActivityList
                items={recentActivity}
                onSelectId={(id) => setSelectedId(id)}
              />
            </div>
          </div>
        </>
      )}

      <ComplaintDetailDrawer
        complaint={selectedComplaint}
        open={selectedComplaint !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      />
    </div>
  );
}
