'use client';

import React from 'react';
import { ChevronRight } from 'lucide-react';
import { formatShortDate } from '@/lib/domain/complaints';
import type { ComplaintStatus } from '@/lib/domain/types';
import { StatusLabel } from '@/components/campus/StatusLabel';
import { cn } from '@/lib/utils';

interface ActivityItem {
  id: string;
  referenceCode: string;
  title: string;
  status: ComplaintStatus;
  category: string;
  location: string;
  assignedStaffName?: string;
  updatedAt: string;
}

interface RecentActivityListProps {
  items: ActivityItem[];
  onSelectId: (id: string) => void;
}

const NODE_DOT_CLASS: Record<ComplaintStatus, string> = {
  Pending: 'bg-warning ring-warning/20',
  'In Progress': 'bg-info ring-info/20',
  'Awaiting Verification': 'bg-brand ring-brand/20',
  Reopened: 'bg-danger ring-danger/20',
  Resolved: 'bg-success ring-success/20',
};

export function RecentActivityList({
  items,
  onSelectId,
}: RecentActivityListProps) {
  return (
    <section
      aria-label="Recently updated tickets"
      className="rounded-2xl border border-border bg-surface p-4 sm:p-5"
    >
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Recently Updated
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Tickets most recently changed in your scope — tap to open one
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">
          No tickets in your scope yet.
        </p>
      ) : (
        <ol className="relative mt-4 space-y-3 border-l border-border pl-4">
          {items.map((entry) => (
            <li key={entry.id} className="relative">
              <span
                aria-hidden="true"
                className={cn(
                  'absolute -left-[21px] top-2 h-2.5 w-2.5 rounded-full ring-4',
                  NODE_DOT_CLASS[entry.status]
                )}
              />
              <button
                type="button"
                onClick={() => onSelectId(entry.id)}
                className="group w-full rounded-xl border border-transparent px-2.5 py-2 text-left transition-colors hover:border-border hover:bg-surface-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <StatusLabel status={entry.status} />
                    <span className="font-mono-tabular text-[11px] text-muted-foreground">
                      {entry.referenceCode}
                    </span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-muted-foreground">
                    {formatShortDate(entry.updatedAt)}
                  </span>
                </div>

                <p className="mt-1 line-clamp-1 text-sm font-medium text-foreground">
                  {entry.title}
                </p>

                <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="truncate">
                    {entry.assignedStaffName
                      ? `Assigned: ${entry.assignedStaffName}`
                      : `${entry.category} · ${entry.location}`}
                  </span>
                  <ChevronRight
                    className="h-3.5 w-3.5 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
