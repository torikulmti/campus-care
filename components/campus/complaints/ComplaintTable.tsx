'use client';

import React from 'react';
import { Paperclip } from 'lucide-react';
import {
  formatShortDate,
  normalizeComplaintAttachments,
} from '@/lib/domain/complaints';
import type { Complaint, UserRole } from '@/lib/domain/types';
import { PriorityLabel, StatusLabel } from '@/components/campus/StatusLabel';

interface ComplaintTableProps {
  complaints: Complaint[];
  mode: UserRole;
  onSelect: (complaint: Complaint) => void;
}

function getRowActionHint(
  item: Complaint,
  mode: UserRole
): { label: string; urgent: boolean } | null {
  if (mode === 'student' && item.status === 'Awaiting Verification') {
    return { label: 'Verify Fix', urgent: true };
  }
  if (mode === 'admin' && !item.assignedStaffUid && item.status !== 'Resolved') {
    return { label: 'Assign Staff', urgent: true };
  }
  if (mode !== 'student' && item.status === 'Reopened') {
    return { label: 'Follow Up', urgent: true };
  }
  return null;
}

export function ComplaintTable({
  complaints,
  mode,
  onSelect,
}: ComplaintTableProps) {
  return (
    <>
      {/* Desktop Table */}
      <div className="hidden overflow-x-auto rounded-2xl border border-border bg-surface md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              <th className="px-5 py-3.5">Reference &amp; Issue</th>
              <th className="px-4 py-3.5">Category</th>
              {mode !== 'student' && <th className="px-4 py-3.5">Reporter</th>}
              <th className="px-4 py-3.5">Assigned Staff</th>
              <th className="px-4 py-3.5">Priority</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-5 py-3.5 text-right">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {complaints.map((item) => {
              const attCount = normalizeComplaintAttachments(item).length;
              const actionHint = getRowActionHint(item, mode);
              return (
                <tr
                  key={item.id}
                  onClick={() => onSelect(item)}
                  className="cursor-pointer transition-colors hover:bg-surface-muted/60"
                >
                  <td className="px-5 py-4">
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
                      {actionHint && (
                        <span className="rounded-md border border-brand/35 bg-brand-soft/40 px-1.5 py-0.5 text-[10px] font-semibold text-brand">
                          {actionHint.label}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelect(item)}
                      aria-label={`Open ticket ${item.referenceCode}: ${item.title}`}
                      className="mt-0.5 block text-left font-medium text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-brand"
                    >
                      {item.title}
                    </button>
                    <p className="text-xs text-muted-foreground">
                      {item.location}
                    </p>
                  </td>
                  <td className="px-4 py-4 text-xs font-medium text-foreground">
                    {item.category}
                  </td>
                  {mode !== 'student' && (
                    <td className="px-4 py-4">
                      <p className="text-xs font-medium text-foreground">
                        {item.userName}
                      </p>
                      {item.userStudentId && (
                        <p className="font-mono-tabular text-[11px] text-muted-foreground">
                          {item.userStudentId}
                        </p>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-4 text-xs text-foreground">
                    {item.assignedStaffName ?? (
                      <span className="text-muted-foreground">Unassigned</span>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <PriorityLabel priority={item.priority} />
                  </td>
                  <td className="px-4 py-4">
                    <StatusLabel status={item.status} />
                  </td>
                  <td className="px-5 py-4 text-right font-mono-tabular text-xs text-muted-foreground">
                    {formatShortDate(item.updatedAt)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked Cards */}
      <div className="space-y-3 md:hidden">
        {complaints.map((item) => {
          const attCount = normalizeComplaintAttachments(item).length;
          const actionHint = getRowActionHint(item, mode);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item)}
              className="w-full space-y-2.5 rounded-2xl border border-border bg-surface p-4 text-left transition-colors hover:bg-surface-muted/50"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-xs font-semibold text-muted-foreground">
                    {item.referenceCode}
                  </span>
                  {actionHint && (
                    <span className="rounded-md border border-brand/35 bg-brand-soft/40 px-1.5 py-0.5 text-[10px] font-semibold text-brand">
                      {actionHint.label}
                    </span>
                  )}
                </div>
                <StatusLabel status={item.status} />
              </div>
              <p className="text-sm font-semibold text-foreground">
                {item.title}
              </p>
              <p className="text-xs text-muted-foreground">{item.location}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs text-muted-foreground">
                <span>
                  {item.category} ·{' '}
                  {item.assignedStaffName ?? 'Unassigned'}
                </span>
                <div className="flex items-center gap-2">
                  {attCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-foreground">
                      <Paperclip className="h-3 w-3" aria-hidden="true" />
                      {attCount}
                    </span>
                  )}
                  <PriorityLabel priority={item.priority} />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </>
  );
}
