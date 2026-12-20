'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronRight, Paperclip } from 'lucide-react';
import {
  formatShortDate,
  normalizeComplaintAttachments,
} from '@/lib/domain/complaints';
import type { Complaint, UserRole } from '@/lib/domain/types';
import { PriorityLabel, StatusLabel } from '@/components/campus/StatusLabel';

interface RecentComplaintsTableProps {
  complaints: Complaint[];
  role: UserRole;
  onSelect: (complaint: Complaint) => void;
}

export function RecentComplaintsTable({
  complaints,
  role,
  onSelect,
}: RecentComplaintsTableProps) {
  const viewAllHref =
    role === 'admin'
      ? '/manage'
      : role === 'staff'
        ? '/assigned'
        : '/complaints';

  const heading =
    role === 'admin'
      ? 'Recent Campus Submissions'
      : role === 'staff'
        ? 'Your Assigned Tickets'
        : 'My Recent Complaints';

  const rows = [...complaints]
    .sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    )
    .slice(0, 6);

  return (
    <div className="rounded-2xl border border-border bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">{heading}</h2>
          <p className="text-xs text-muted-foreground">
            Tap any ticket to inspect details, photos, and timeline notes
          </p>
        </div>
        <Link
          href={viewAllHref}
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-brand hover:underline"
        >
          View all
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="px-6 py-10 text-center text-sm text-muted-foreground">
          {role === 'student'
            ? 'You have not submitted any campus complaints yet.'
            : role === 'staff'
              ? 'No maintenance tickets are currently assigned to you.'
              : 'No complaints recorded yet.'}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  <th className="px-5 py-3">Ticket</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((item) => {
                  const attCount = normalizeComplaintAttachments(item).length;
                  return (
                    <tr
                      key={item.id}
                      onClick={() => onSelect(item)}
                      className="cursor-pointer transition-colors hover:bg-surface-muted/60"
                    >
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => onSelect(item)}
                          aria-label={`Open ticket ${item.referenceCode}: ${item.title}`}
                          className="block text-left font-medium text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-brand"
                        >
                          {item.title}
                        </button>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span className="font-mono-tabular">
                            {item.referenceCode}
                          </span>
                          <span>·</span>
                          <span className="truncate">{item.location}</span>
                          {attCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-foreground">
                              <Paperclip className="h-3 w-3" aria-hidden="true" />
                              {attCount}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-foreground">
                        {item.category}
                      </td>
                      <td className="px-4 py-3.5">
                        <PriorityLabel priority={item.priority} />
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusLabel status={item.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono-tabular text-xs text-muted-foreground">
                        {formatShortDate(item.updatedAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="divide-y divide-border md:hidden">
            {rows.map((item) => {
              const attCount = normalizeComplaintAttachments(item).length;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item)}
                  className="w-full space-y-2 px-4 py-3.5 text-left transition-colors hover:bg-surface-muted/50 active:bg-surface-muted/70"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-xs font-semibold text-muted-foreground">
                        {item.referenceCode}
                      </span>
                      {attCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Paperclip className="h-3 w-3" aria-hidden="true" />
                          {attCount}
                        </span>
                      )}
                    </div>
                    <StatusLabel status={item.status} />
                  </div>
                  <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                    {item.title}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {item.category} · {item.location}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <PriorityLabel priority={item.priority} />
                    <div className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
                      <span className="font-mono-tabular text-[11px]">
                        {formatShortDate(item.updatedAt)}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
