'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Download, FilePlus2, Inbox } from 'lucide-react';
import { toast } from 'sonner';
import {
  filterAndSortComplaints,
  serializeComplaintsToCsv,
} from '@/lib/domain/complaints';
import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  UserRole,
} from '@/lib/domain/types';
import { COMPLAINT_PRIORITIES, COMPLAINT_STATUSES } from '@/lib/domain/constants';
import { CAMPUS_CATEGORIES } from '@/lib/domain/categories';
import { useCampusData } from '@/lib/providers/CampusDataProvider';
import { ComplaintDetailDrawer } from '@/components/campus/drawer/ComplaintDetailDrawer';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { ComplaintFilterBar } from './complaints/ComplaintFilterBar';
import { ComplaintTable } from './complaints/ComplaintTable';

interface ManageComplaintsViewProps {
  mode: UserRole;
}

type QuickTabKey =
  | 'all'
  | 'triage'
  | 'active'
  | 'verify'
  | 'reopened'
  | 'resolved';

export function ManageComplaintsView({ mode }: ManageComplaintsViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { complaints, loadingComplaints, dataError, retryLoad } =
    useCampusData();

  const searchParams = useSearchParams();
  const paramStatus = searchParams?.get('status') ?? '';
  const paramCategory = searchParams?.get('category') ?? '';
  const paramPriority = searchParams?.get('priority') ?? '';
  const paramRef = searchParams?.get('ref') ?? '';

  const [search, setSearch] = useState(
    () => searchParams?.get('q') ?? searchParams?.get('search') ?? ''
  );
  const [category, setCategory] = useState<ComplaintCategory | 'All'>(() =>
    CAMPUS_CATEGORIES.some((c) => c.id === paramCategory)
      ? (paramCategory as ComplaintCategory)
      : 'All'
  );
  const [status, setStatus] = useState<ComplaintStatus | 'All'>(() =>
    (COMPLAINT_STATUSES as readonly string[]).includes(paramStatus)
      ? (paramStatus as ComplaintStatus)
      : 'All'
  );
  const [priority, setPriority] = useState<ComplaintPriority | 'All'>(() =>
    (COMPLAINT_PRIORITIES as readonly string[]).includes(paramPriority)
      ? (paramPriority as ComplaintPriority)
      : 'All'
  );

  const consumedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!paramRef || complaints.length === 0) return;
    if (consumedRef.current === paramRef) return;
    const match = complaints.find(
      (c) => c.referenceCode === paramRef || c.id === paramRef
    );
    if (match) {
      consumedRef.current = paramRef;
      setSelectedId(match.id);
    }
  }, [paramRef, complaints]);

  const clearRefParam = () => {
    if (!paramRef) return;
    consumedRef.current = paramRef;
    const next = new URLSearchParams(searchParams?.toString() ?? '');
    next.delete('ref');
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const showRefNotFound =
    Boolean(paramRef) &&
    !loadingComplaints &&
    complaints.length > 0 &&
    !complaints.some(
      (c) => c.referenceCode === paramRef || c.id === paramRef
    );
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParams?.toString() ?? '');
      const setOrDelete = (key: string, value: string) => {
        if (value && value !== 'All') next.set(key, value);
        else next.delete(key);
      };
      setOrDelete('status', status);
      setOrDelete('category', category);
      setOrDelete('priority', priority);
      if (search.trim()) next.set('q', search.trim());
      else next.delete('q');
      next.delete('search');
      const qs = next.toString();
      const target = qs ? `${pathname}?${qs}` : pathname;
      const current = `${pathname}?${searchParams?.toString() ?? ''}`.replace(
        /\?$/,
        ''
      );
      if (target !== current) {
        router.replace(target, { scroll: false });
      }
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, category, priority, search, pathname]);

  const [assignment, setAssignment] = useState<
    'All' | 'Assigned' | 'Unassigned'
  >('All');
  const [quickTab, setQuickTab] = useState<QuickTabKey>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const quickTabs = useMemo(() => {
    const counts = {
      all: complaints.length,
      unassigned: complaints.filter(
        (c) => !c.assignedStaffUid && c.status !== 'Resolved'
      ).length,
      inProgress: complaints.filter((c) => c.status === 'In Progress').length,
      verify: complaints.filter((c) => c.status === 'Awaiting Verification')
        .length,
      reopened: complaints.filter((c) => c.status === 'Reopened').length,
      resolved: complaints.filter((c) => c.status === 'Resolved').length,
      openStudent: complaints.filter(
        (c) => c.status === 'Pending' || c.status === 'In Progress' || c.status === 'Reopened'
      ).length,
      staffAction: complaints.filter(
        (c) => c.status === 'Pending' || c.status === 'In Progress' || c.status === 'Reopened'
      ).length,
    };

    if (mode === 'admin') {
      return [
        { key: 'all' as const, label: 'All', count: counts.all },
        { key: 'triage' as const, label: 'Needs Triage', count: counts.unassigned },
        { key: 'active' as const, label: 'In Progress', count: counts.inProgress },
        { key: 'verify' as const, label: 'Awaiting Verify', count: counts.verify },
        { key: 'reopened' as const, label: 'Reopened', count: counts.reopened },
        { key: 'resolved' as const, label: 'Resolved', count: counts.resolved },
      ];
    }
    if (mode === 'staff') {
      return [
        { key: 'all' as const, label: 'All Assigned', count: counts.all },
        { key: 'active' as const, label: 'Action Needed', count: counts.staffAction },
        { key: 'verify' as const, label: 'Awaiting Verification', count: counts.verify },
        { key: 'resolved' as const, label: 'Resolved', count: counts.resolved },
      ];
    }
    return [
      { key: 'all' as const, label: 'All', count: counts.all },
      { key: 'active' as const, label: 'Open', count: counts.openStudent },
      { key: 'verify' as const, label: 'Awaiting Verification', count: counts.verify },
      { key: 'resolved' as const, label: 'Resolved', count: counts.resolved },
    ];
  }, [complaints, mode]);

  const filtered = useMemo(() => {
    const base = filterAndSortComplaints(complaints, {
      search,
      category,
      status,
      priority,
      assignment: mode === 'admin' ? assignment : 'All',
      sortBy: 'newest',
    });

    if (quickTab === 'all') return base;
    if (quickTab === 'triage') {
      return base.filter((c) => !c.assignedStaffUid && c.status !== 'Resolved');
    }
    if (quickTab === 'active') {
      return mode === 'admin'
        ? base.filter((c) => c.status === 'In Progress')
        : base.filter(
            (c) =>
              c.status === 'Pending' ||
              c.status === 'In Progress' ||
              c.status === 'Reopened'
          );
    }
    if (quickTab === 'verify') {
      return base.filter((c) => c.status === 'Awaiting Verification');
    }
    if (quickTab === 'reopened') {
      return base.filter((c) => c.status === 'Reopened');
    }
    return base.filter((c) => c.status === 'Resolved');
  }, [assignment, category, complaints, mode, priority, quickTab, search, status]);

  const selectedComplaint = useMemo(
    () => complaints.find((item) => item.id === selectedId) ?? null,
    [complaints, selectedId]
  );

  const hasActiveFilters =
    quickTab !== 'all' ||
    search.trim().length > 0 ||
    category !== 'All' ||
    status !== 'All' ||
    priority !== 'All' ||
    (mode === 'admin' && assignment !== 'All');

  const handleReset = () => {
    setQuickTab('all');
    setSearch('');
    setCategory('All');
    setStatus('All');
    setPriority('All');
    setAssignment('All');
  };

  const handleExportCsv = () => {
    const csv = serializeComplaintsToCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `smart-campus-complaints-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} complaint records to CSV.`);
  };

  const headerCopy =
    mode === 'student'
      ? {
          eyebrow: 'Student Submissions',
          title: 'My Complaints',
          description:
            'Only complaints submitted from your account appear here. Click any row to inspect technician notes and attached evidence.',
        }
      : mode === 'staff'
        ? {
            eyebrow: 'Maintenance Staff Queue',
            title: 'Assigned Complaints',
            description:
              'Strictly isolated to maintenance tickets assigned to you. Open any ticket to post repair progress or mark it resolved.',
          }
        : {
            eyebrow: 'Campus Operations',
            title: 'Manage All Complaints',
            description:
              'Triage incoming campus reports, assign maintenance technicians, adjust urgency, and export filtered reports.',
          };

  return (
    <div className="space-y-6">
      {dataError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
        >
          <span>
            {dataError}
            {complaints.length > 0 ? ' Showing last known data.' : ''}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={retryLoad}>
            Retry
          </Button>
        </div>
      )}
      {!loadingComplaints && complaints.length >= 200 && (
        <p
          role="status"
          className="rounded-lg border border-warning/30 bg-warning/5 px-4 py-2.5 text-xs text-foreground"
        >
          Showing the first 200 tickets. Use search and filters to narrow the
          list — older tickets may not appear until filters are applied.
        </p>
      )}
      {showRefNotFound && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/30 bg-warning/5 px-4 py-3 text-sm text-foreground"
        >
          <span>
            Ticket <strong>{paramRef}</strong> was not found in your list. It
            may belong to another account or have been reassigned.
          </span>
          <Button type="button" variant="outline" size="sm" onClick={clearRefParam}>
            Dismiss
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">
            {headerCopy.eyebrow}
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {headerCopy.title}
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {headerCopy.description}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {mode === 'student' && (
            <Button asChild>
              <Link href="/submit">
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                Submit Complaint
              </Link>
            </Button>
          )}
          {mode === 'admin' && (
            <Button
              type="button"
              variant="outline"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Export CSV ({filtered.length})
            </Button>
          )}
        </div>
      </div>

      {/* Role-Scoped Quick Status Tabs */}
      <div
        role="group"
        aria-label="Filter complaints by workflow stage"
        className="flex flex-wrap gap-2"
      >
        {quickTabs.map((tab) => {
          const active = quickTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              aria-pressed={active}
              onClick={() => setQuickTab(tab.key)}
              className={cn(
                'inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors',
                active
                  ? 'border-brand bg-brand-soft/35 text-foreground'
                  : 'border-border bg-surface text-muted-foreground hover:bg-surface-muted hover:text-foreground'
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  'rounded-md px-1.5 py-0.5 font-mono-tabular text-[10px]',
                  active
                    ? 'bg-brand text-brand-foreground'
                    : 'bg-surface-muted text-muted-foreground'
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      <ComplaintFilterBar
        search={search}
        onSearchChange={setSearch}
        category={category}
        onCategoryChange={setCategory}
        status={status}
        onStatusChange={setStatus}
        priority={priority}
        onPriorityChange={setPriority}
        assignment={assignment}
        onAssignmentChange={setAssignment}
        showAssignmentFilter={mode === 'admin'}
        onReset={handleReset}
        hasActiveFilters={hasActiveFilters}
      />

      {loadingComplaints ? (
        <div className="space-y-3">
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-16 rounded-2xl" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-6 py-14 text-center">
          <Inbox
            className="h-8 w-8 text-muted-foreground"
            aria-hidden="true"
          />
          <h2 className="mt-3 text-base font-semibold text-foreground">
            {hasActiveFilters
              ? 'No matching complaints'
              : mode === 'staff'
                ? 'No tickets assigned to you'
                : 'No complaints found'}
          </h2>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {hasActiveFilters
              ? 'Try clearing or adjusting your active search and filter selections.'
              : mode === 'student'
                ? 'Submit your first campus service report to start tracking resolution progress.'
                : 'Assigned campus maintenance requests will appear here automatically.'}
          </p>
          {hasActiveFilters && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
              className="mt-4"
            >
              Reset Filters
            </Button>
          )}
        </div>
      ) : (
        <ComplaintTable
          complaints={filtered}
          mode={mode}
          onSelect={(item) => setSelectedId(item.id)}
        />
      )}

      <ComplaintDetailDrawer
        complaint={selectedComplaint}
        open={selectedComplaint !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedId(null);
            clearRefParam();
          }
        }}
      />
    </div>
  );
}
