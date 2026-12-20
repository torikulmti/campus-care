'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Send,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  Complaint,
  ComplaintPriority,
  ComplaintStatus,
  StaffDirectoryMember,
  UserRole,
} from '@/lib/domain/types';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

interface ComplaintActionPanelProps {
  complaint: Complaint;
  actorRole: UserRole;
  staffDirectory: StaffDirectoryMember[];
  onUpdateStatus: (input: {
    complaintId: string;
    status: ComplaintStatus;
    priority?: ComplaintPriority;
    assignedStaffUid?: string | null;
    assignedStaffName?: string | null;
    isInternal?: boolean;
    comment: string;
  }) => Promise<unknown>;
  onUpdated: () => Promise<void>;
}

const ADMIN_STATUS_OPTIONS: ComplaintStatus[] = [
  'Pending',
  'In Progress',
  'Awaiting Verification',
  'Reopened',
  'Resolved',
];

const ADMIN_QUICK_NOTES = [
  'Assigned to department technician for on-site inspection.',
  'Priority check requested — disrupts scheduled classes.',
  'Please coordinate with the room/lab supervisor on arrival.',
] as const;

const STAFF_PROGRESS_NOTES = [
  'Inspected site and confirmed fault; troubleshooting underway.',
  'Replacement component required; follow-up repair scheduled.',
] as const;

const STAFF_COMPLETE_NOTES = [
  'Issue repaired and tested on-site. Ready for student verification.',
  'Fault resolved and equipment verified working normally.',
] as const;

export function ComplaintActionPanel({
  complaint,
  actorRole,
  staffDirectory,
  onUpdateStatus,
  onUpdated,
}: ComplaintActionPanelProps) {
  const defaultAdminMode =
    !complaint.assignedStaffUid ||
    complaint.status === 'Pending' ||
    complaint.status === 'Reopened'
      ? 'assign'
      : 'status';

  const [adminMode, setAdminMode] = useState<'assign' | 'status'>(
    defaultAdminMode
  );
  const [staffMode, setStaffMode] = useState<'progress' | 'complete'>(
    complaint.status === 'Awaiting Verification' ? 'complete' : 'progress'
  );

  const [status, setStatus] = useState<ComplaintStatus>(
    actorRole === 'staff'
      ? complaint.status === 'Awaiting Verification'
        ? 'Awaiting Verification'
        : 'In Progress'
      : complaint.status
  );
  const [priority, setPriority] = useState<ComplaintPriority>(
    complaint.priority
  );
  const [assignedStaffUid, setAssignedStaffUid] = useState<string>(
    complaint.assignedStaffUid ?? 'unassigned'
  );
  const [isInternal, setIsInternal] = useState(false);
  const [comment, setComment] = useState('');
  const [commentError, setCommentError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const sortedStaff = useMemo(() => {
    return [...staffDirectory].sort((a, b) => {
      const aMatch = a.specialty.includes(complaint.category) ? 1 : 0;
      const bMatch = b.specialty.includes(complaint.category) ? 1 : 0;
      return bMatch - aMatch;
    });
  }, [complaint.category, staffDirectory]);

  if (actorRole === 'student') {
    return null;
  }

  if (actorRole === 'staff' && complaint.status === 'Resolved') {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-muted/60 p-4 text-xs text-muted-foreground">
        <Lock
          className="mt-0.5 h-4 w-4 shrink-0 text-foreground"
          aria-hidden="true"
        />
        <p>
          This ticket is marked{' '}
          <strong className="text-foreground">Resolved</strong> and locked for
          maintenance staff. Contact a Campus Administrator if it needs to be
          reopened.
        </p>
      </div>
    );
  }

  const effectiveStatus: ComplaintStatus =
    actorRole === 'staff'
      ? staffMode === 'complete'
        ? 'Awaiting Verification'
        : 'In Progress'
      : status;

  const internalAllowed =
    effectiveStatus !== 'Awaiting Verification' &&
    effectiveStatus !== 'Resolved';

  const selectedStaff =
    actorRole === 'admin' && assignedStaffUid !== 'unassigned'
      ? staffDirectory.find((m) => m.uid === assignedStaffUid)
      : undefined;

  const audienceSummary = (() => {
    if (effectiveStatus === 'Awaiting Verification') {
      return `Emailed to ${complaint.userName} (Student) for resolution confirmation.`;
    }
    if (internalAllowed && isInternal) {
      return 'Internal only — emailed to Staff & Admin, hidden from the student.';
    }
    if (actorRole === 'admin' && selectedStaff) {
      return `Visible on timeline & emailed to ${selectedStaff.name} (Staff) + ${complaint.userName} (Student).`;
    }
    return actorRole === 'staff'
      ? `Visible on timeline & emailed to ${complaint.userName} (Student).`
      : 'Visible on timeline & emailed to the submitting student.';
  })();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (comment.trim().length < 4) {
      setCommentError('Enter a brief note (at least 4 characters).');
      return;
    }
    setCommentError('');

    setSubmitting(true);
    try {
      const savedUpdate = await onUpdateStatus({
        complaintId: complaint.id,
        status: effectiveStatus,
        priority: actorRole === 'admin' ? priority : undefined,
        assignedStaffUid:
          actorRole === 'admin'
            ? assignedStaffUid === 'unassigned'
              ? null
              : (selectedStaff?.uid ?? assignedStaffUid)
            : undefined,
        assignedStaffName:
          actorRole === 'admin'
            ? assignedStaffUid === 'unassigned'
              ? null
              : selectedStaff
                ? selectedStaff.name
                : undefined
            : undefined,
        isInternal: internalAllowed ? isInternal : false,
        comment: comment.trim(),
      });

      setComment('');
      setIsInternal(false);
      const emailSummary = (
        savedUpdate as typeof savedUpdate & {
          emailSummary?: { sent: number; failed: number; skipped: number };
        }
      ).emailSummary;
      if (emailSummary && emailSummary.failed > 0) {
        toast.error(
          `Saved, but email delivery failed for ${emailSummary.failed} recipient(s). The ticket update is visible in the timeline.`
        );
      } else if (effectiveStatus === 'Awaiting Verification') {
        toast.success('Marked complete — student notified to confirm resolution.');
      } else if (actorRole === 'admin') {
        toast.success('Complaint triage & dispatch saved.');
      } else {
        toast.success('Maintenance progress posted.');
      }
      await onUpdated();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to save update.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const quickNotes =
    actorRole === 'admin'
      ? ADMIN_QUICK_NOTES
      : staffMode === 'complete'
        ? STAFF_COMPLETE_NOTES
        : STAFF_PROGRESS_NOTES;

  return (
    <form
      onSubmit={handleSave}
      className="space-y-4 rounded-xl border border-border bg-surface-muted/40 p-4"
    >
      {/* Header + Mode Switcher */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-foreground">
            {actorRole === 'admin' ? (
              <UserCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            ) : (
              <Wrench className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            )}
            <span>
              {actorRole === 'admin'
                ? 'Administrator Triage & Dispatch'
                : 'Technician Action'}
            </span>
          </p>
        </div>

        {actorRole === 'admin' ? (
          <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-surface p-1">
            <button
              type="button"
              onClick={() => setAdminMode('assign')}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                adminMode === 'assign'
                  ? 'bg-brand text-brand-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Assign &amp; Dispatch
            </button>
            <button
              type="button"
              onClick={() => setAdminMode('status')}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                adminMode === 'status'
                  ? 'bg-brand text-brand-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Update Status
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-surface p-1">
            <button
              type="button"
              onClick={() => setStaffMode('progress')}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                staffMode === 'progress'
                  ? 'bg-brand text-brand-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Log Progress
            </button>
            <button
              type="button"
              onClick={() => {
                setStaffMode('complete');
                setIsInternal(false);
              }}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                staffMode === 'complete'
                  ? 'bg-brand text-brand-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Mark Complete
            </button>
          </div>
        )}
      </div>

      {/* Admin: Assign & Priority OR Status Override */}
      {actorRole === 'admin' && adminMode === 'assign' && (
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_140px]">
          <div className="space-y-1.5">
            <Label htmlFor="drawer-assignee">Assign Campus Technician</Label>
            <Select
              value={assignedStaffUid}
              onValueChange={(val) => {
                setAssignedStaffUid(val);
                if (
                  val !== 'unassigned' &&
                  (status === 'Pending' || status === 'Reopened')
                ) {
                  setStatus('In Progress');
                }
              }}
            >
              <SelectTrigger id="drawer-assignee">
                <SelectValue placeholder="Unassigned" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {sortedStaff.map((member) => {
                  const isMatch = member.specialty.includes(complaint.category);
                  return (
                    <SelectItem key={member.uid} value={member.uid}>
                      {member.name}
                      {isMatch
                        ? ` · Recommended (${complaint.category})`
                        : ` · ${member.department}`}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="drawer-priority">Priority</Label>
            <Select
              value={priority}
              onValueChange={(val) => setPriority(val as ComplaintPriority)}
            >
              <SelectTrigger id="drawer-priority">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Low">Low</SelectItem>
                <SelectItem value="Medium">Medium</SelectItem>
                <SelectItem value="High">High</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {actorRole === 'admin' && adminMode === 'status' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="drawer-status">Ticket Status</Label>
            <Select
              value={status}
              onValueChange={(val) => {
                const next = val as ComplaintStatus;
                setStatus(next);
                if (next === 'Awaiting Verification' || next === 'Resolved') {
                  setIsInternal(false);
                }
              }}
            >
              <SelectTrigger id="drawer-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ADMIN_STATUS_OPTIONS.map((opt) => (
                  <SelectItem key={opt} value={opt}>
                    {opt}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="drawer-priority-override">Priority</Label>
            <Select
              value={priority}
              onValueChange={(val) => setPriority(val as ComplaintPriority)}
            >
              <SelectTrigger id="drawer-priority-override">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Low">Low</SelectItem>
                <SelectItem value="Medium">Medium</SelectItem>
                <SelectItem value="High">High</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {actorRole === 'staff' && staffMode === 'complete' && (
        <div className="rounded-lg border border-brand/30 bg-brand-soft/25 px-3 py-2.5 text-xs text-foreground">
          Submitting moves this ticket to{' '}
          <strong>Awaiting Verification</strong> and emails{' '}
          <strong>{complaint.userName}</strong> to confirm or reopen the repair.
        </div>
      )}

      {/* Clear Note Label + Audience Pill + Quick Presets */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="drawer-comment">
            {actorRole === 'admin'
              ? adminMode === 'assign'
                ? 'Dispatch Instructions / Triage Note'
                : 'Status Update Note'
              : staffMode === 'complete'
                ? 'Completion Summary (for Student Verification)'
                : 'Repair Progress Note'}
          </Label>
        </div>

        <div className="flex items-start gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-[11px] text-muted-foreground">
          {internalAllowed && isInternal ? (
            <EyeOff className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
          ) : (
            <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
          )}
          <span className="leading-snug">{audienceSummary}</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {quickNotes.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setComment(preset)}
              className="rounded-md border border-border bg-surface px-2.5 py-1 text-left text-[11px] text-muted-foreground transition-colors hover:border-brand/50 hover:text-foreground"
            >
              + {preset}
            </button>
          ))}
        </div>

        <Textarea
          id="drawer-comment"
          aria-invalid={Boolean(commentError)}
          aria-describedby={commentError ? 'drawer-comment-error' : undefined}
          rows={3}
          placeholder={
            actorRole === 'admin'
              ? 'Write instructions for the assigned technician or an update for the student...'
              : staffMode === 'complete'
                ? 'Summarize what was repaired or replaced so the student can verify...'
                : 'Describe your inspection findings or next repair step...'
          }
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            if (commentError) setCommentError('');
          }}
        />
        {commentError && (
          <p id="drawer-comment-error" role="alert" className="text-xs text-danger">
            {commentError}
          </p>
        )}
      </div>

      {internalAllowed && (
        <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border bg-surface px-3 py-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={isInternal}
            onChange={(e) => setIsInternal(e.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 accent-[var(--brand-primary-strong)]"
          />
          <span>
            <strong className="text-foreground">
              Internal note (Staff &amp; Admin only)
            </strong>{' '}
            — hide from student timeline and exclude from student emails.
          </span>
        </label>
      )}

      <Button type="submit" disabled={submitting} className="w-full">
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : actorRole === 'admin' && adminMode === 'assign' ? (
          <Send className="h-4 w-4" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        )}
        <span>
          {submitting
            ? 'Saving Update...'
            : actorRole === 'admin'
              ? adminMode === 'assign'
                ? selectedStaff
                  ? `Assign to ${selectedStaff.name} & Notify`
                  : 'Save Triage Note'
                : 'Save Status Update'
              : staffMode === 'complete'
                ? 'Mark Complete & Notify Student'
                : 'Post Progress Update'}
        </span>
      </Button>
    </form>
  );
}
