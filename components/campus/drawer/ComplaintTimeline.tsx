'use client';

import React from 'react';
import { Lock } from 'lucide-react';
import { formatDateTime } from '@/lib/domain/complaints';
import { ROLE_METADATA } from '@/lib/domain/rbac';
import type { ComplaintUpdate } from '@/lib/domain/types';
import { StatusLabel } from '@/components/campus/StatusLabel';

interface ComplaintTimelineProps {
  updates: ComplaintUpdate[];
  loading: boolean;
  showAudienceBadge?: boolean;
}

export function ComplaintTimeline({
  updates,
  loading,
  showAudienceBadge = false,
}: ComplaintTimelineProps) {
  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
        Audit Timeline
      </p>

      {loading ? (
        <p className="text-xs text-muted-foreground">Loading history...</p>
      ) : updates.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No updates recorded yet.
        </p>
      ) : (
        <ol className="space-y-3.5 border-l border-border pl-4">
          {updates.map((entry) => (
            <li key={entry.id} className="relative space-y-1">
              <span
                aria-hidden="true"
                className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-brand"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusLabel status={entry.status} />
                  {entry.isInternal ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                      Internal · Staff &amp; Admin
                    </span>
                  ) : (
                    showAudienceBadge && (
                      <span className="rounded-md border border-border bg-surface px-1.5 py-0.5 text-[10px] text-muted-foreground">
                        Visible to Student
                      </span>
                    )
                  )}
                </div>
                <span className="text-[11px] tabular-nums text-muted-foreground">
                  {formatDateTime(entry.createdAt)}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-foreground">
                {entry.comment}
              </p>
              <p className="text-xs text-muted-foreground">
                {entry.updatedByName} · {ROLE_METADATA[entry.updatedByRole].label}
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
