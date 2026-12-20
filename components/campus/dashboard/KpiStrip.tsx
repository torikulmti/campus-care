'use client';

import React from 'react';
import {
  CheckCircle2,
  Clock,
  FolderKanban,
  Wrench,
} from 'lucide-react';
import type { DashboardMetrics, UserRole } from '@/lib/domain/types';

interface KpiStripProps {
  metrics: DashboardMetrics;
  role: UserRole;
}

export function KpiStrip({ metrics, role }: KpiStripProps) {
  const cards = [
    {
      label:
        role === 'student'
          ? 'My Submissions'
          : role === 'staff'
            ? 'Assigned to Me'
            : 'Total Campus Tickets',
      value: metrics.total,
      meta:
        role === 'admin'
          ? `${metrics.unassignedCount} unassigned open`
          : `${metrics.resolutionRate}% resolved`,
      icon: FolderKanban,
      iconBg: 'bg-brand/10 text-brand',
    },
    {
      label: 'Pending',
      value: metrics.pending,
      meta: role === 'staff' ? 'Awaiting start' : 'Queued for triage',
      icon: Clock,
      iconBg: 'bg-warning/12 text-warning',
    },
    {
      label: 'In Progress + Verify',
      value:
        metrics.inProgress +
        metrics.awaitingVerification +
        metrics.reopened,
      meta:
        metrics.awaitingVerification > 0
          ? `${metrics.awaitingVerification} awaiting verification`
          : metrics.reopened > 0
            ? `${metrics.reopened} reopened`
            : 'Active maintenance',
      icon: Wrench,
      iconBg: 'bg-info/12 text-info',
    },
    {
      label: 'Resolved',
      value: metrics.resolved,
      meta: `${metrics.resolutionRate}% completion rate`,
      icon: CheckCircle2,
      iconBg: 'bg-success/12 text-success',
    },
  ];

  return (
    <section
      aria-label="Key metrics"
      className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-2xl border border-border bg-surface p-3.5 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-xs font-medium text-muted-foreground">
                {card.label}
              </p>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${card.iconBg}`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums tracking-tight text-foreground sm:mt-3 sm:text-3xl">
              {card.value}
            </p>
            <p className="mt-1 truncate text-[11px] tabular-nums text-muted-foreground sm:text-xs">
              {card.meta}
            </p>
          </div>
        );
      })}
    </section>
  );
}
