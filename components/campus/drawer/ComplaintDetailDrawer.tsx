'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Mail,
  MapPin,
  RotateCcw,
  Tag,
  User,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  formatDateTime,
  getStatusStepIndex,
  normalizeComplaintAttachments,
} from '@/lib/domain/complaints';
import type {
  Complaint,
  ComplaintUpdate,
  NotificationLogEntry,
} from '@/lib/domain/types';
import { useCampusData } from '@/lib/providers/CampusDataProvider';
import { AttachmentGallery } from '@/components/campus/attachments/AttachmentGallery';
import { PriorityLabel, StatusLabel } from '@/components/campus/StatusLabel';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { ComplaintActionPanel } from './ComplaintActionPanel';
import { ComplaintTimeline } from './ComplaintTimeline';

const LIFECYCLE_STEPS = [
  'Pending',
  'In Progress',
  'Verification',
  'Resolved',
] as const;

interface ComplaintDetailDrawerProps {
  complaint: Complaint | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ComplaintDetailDrawer({
  complaint,
  open,
  onOpenChange,
}: ComplaintDetailDrawerProps) {
  const {
    user,
    activeProviderId,
    staffDirectory,
    loadComplaintUpdates,
    loadComplaintNotificationLogs,
    updateComplaintStatus,
    verifyComplaintResolution,
  } = useCampusData();
  const [updatesState, setUpdatesState] = useState<{
    complaintId: string | null;
    items: ComplaintUpdate[];
    error: boolean;
  }>({ complaintId: null, items: [], error: false });
  const [auditLogs, setAuditLogs] = useState<{
    complaintId: string | null;
    items: NotificationLogEntry[];
    open: boolean;
    loading: boolean;
  }>({ complaintId: null, items: [], open: false, loading: false });

  const [showReopenBox, setShowReopenBox] = useState(false);
  const [confirmArmed, setConfirmArmed] = useState(false);
  const [reopenError, setReopenError] = useState('');
  const [verifyComment, setVerifyComment] = useState('');
  const [verifying, setVerifying] = useState(false);

  const complaintId = complaint?.id ?? null;

  const fetchUpdates = useCallback(async () => {
    if (!complaintId) return;
    try {
      const list = await loadComplaintUpdates(complaintId);
      setUpdatesState({ complaintId, items: list, error: false });
    } catch {
      setUpdatesState((prev) => ({
        complaintId,
        items: prev.complaintId === complaintId ? prev.items : [],
        error: true,
      }));
    }
  }, [complaintId, loadComplaintUpdates]);

  useEffect(() => {
    if (!open || !complaintId) return;
    setShowReopenBox(false);
    setVerifyComment('');
    setConfirmArmed(false);
    setReopenError('');
    setAuditLogs({
      complaintId: null,
      items: [],
      open: false,
      loading: false,
    });
    let active = true;
    loadComplaintUpdates(complaintId)
      .then((list) => {
        if (active)
          setUpdatesState({ complaintId, items: list, error: false });
      })
      .catch(() => {
        if (active) {
          setUpdatesState((prev) => ({
            complaintId,
            items: prev.complaintId === complaintId ? prev.items : [],
            error: true,
          }));
        }
      });
    return () => {
      active = false;
    };
  }, [complaintId, loadComplaintUpdates, open]);

  if (!complaint) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full p-0 sm:max-w-xl">
          <SheetHeader className="shrink-0 px-4 py-4 pr-12 sm:px-6 sm:py-5 sm:pr-14">
            <SheetTitle>Complaint Details</SheetTitle>
            <SheetDescription>Select a complaint to inspect.</SheetDescription>
          </SheetHeader>
        </SheetContent>
      </Sheet>
    );
  }

  const stepIndex = getStatusStepIndex(complaint.status);
  const attachments = normalizeComplaintAttachments(complaint);
  const loadingUpdates = updatesState.complaintId !== complaint.id;
  const visibleUpdates = loadingUpdates ? [] : updatesState.items;

  const canStudentVerify =
    user?.role === 'student' &&
    user.uid === complaint.userId &&
    complaint.status === 'Awaiting Verification';

  const handleConfirmFixed = async () => {
    setVerifying(true);
    try {
      await verifyComplaintResolution({
        complaintId: complaint.id,
        action: 'confirm',
        comment: verifyComment.trim() || undefined,
      });
      toast.success('Resolution confirmed — ticket is now closed.');
      setVerifyComment('');
      await fetchUpdates();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to confirm resolution.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleReopenTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyComment.trim().length < 4) {
      setReopenError(
        'Please describe why the issue is not solved (at least 4 characters).'
      );
      return;
    }
    setReopenError('');
    setVerifying(true);
    try {
      await verifyComplaintResolution({
        complaintId: complaint.id,
        action: 'reopen',
        comment: verifyComment.trim(),
      });
      toast.success(
        'Ticket reopened — technician and administration have been notified.'
      );
      setVerifyComment('');
      setShowReopenBox(false);
      await fetchUpdates();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to reopen complaint.'
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full p-0 sm:max-w-xl">
        <SheetHeader className="shrink-0 space-y-2 border-b border-border px-4 py-4 pr-12 text-left sm:px-6 sm:py-5 sm:pr-14">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="font-mono text-xs font-semibold text-muted-foreground">
              {complaint.referenceCode}
            </span>
            <StatusLabel status={complaint.status} />
            <PriorityLabel priority={complaint.priority} />
            {(complaint.reopenedCount ?? 0) > 0 && (
              <span className="rounded-full border border-danger/30 bg-danger/10 px-2 py-0.5 text-[11px] font-medium text-danger">
                Reopened {complaint.reopenedCount}x
              </span>
            )}
          </div>
          <SheetTitle className="break-words text-base leading-snug text-foreground sm:text-lg">
            {complaint.title}
          </SheetTitle>
          <SheetDescription className="text-xs text-muted-foreground">
            Submitted {formatDateTime(complaint.createdAt)} · Last updated{' '}
            {formatDateTime(complaint.updatedAt)}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:space-y-6 sm:px-6 sm:py-6">
          {/* 4-Stage Lifecycle Stepper */}
          <div className="grid grid-cols-4 gap-2">
            {LIFECYCLE_STEPS.map((step, idx) => {
              const reached = idx <= stepIndex;
              const isReopenedStep =
                complaint.status === 'Reopened' && idx === 1;
              return (
                <div key={step} className="min-w-0 space-y-1.5">
                  <div
                    className={cn(
                      'h-1.5 w-full rounded-full transition-colors',
                      isReopenedStep
                        ? 'bg-danger'
                        : reached
                          ? 'bg-brand'
                          : 'bg-border'
                    )}
                  />
                  <p
                    className={cn(
                      'truncate text-[11px] font-medium sm:text-xs',
                      isReopenedStep
                        ? 'text-danger'
                        : reached
                          ? 'text-foreground'
                          : 'text-muted-foreground'
                    )}
                  >
                    {isReopenedStep ? 'Reopened' : step}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Student Resolution Verification Banner OR Stage Guidance */}
          {canStudentVerify ? (
            <section
              aria-label="Verify complaint resolution"
              className="space-y-3 rounded-xl border border-brand/40 bg-brand-soft/30 p-4"
            >
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand">
                  Student Verification Required
                </p>
                <p className="text-sm font-medium text-foreground">
                  Has this issue actually been resolved to your satisfaction?
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Confirm if the repair is complete, or reopen the ticket so the
                  technician and administration can follow up.
                </p>
              </div>

              {!showReopenBox ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    type="button"
                    disabled={verifying}
                    onClick={() => {
                      if (!confirmArmed) {
                        setConfirmArmed(true);
                        window.setTimeout(() => setConfirmArmed(false), 4000);
                        return;
                      }
                      void handleConfirmFixed();
                    }}
                  >
                    {verifying ? (
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{confirmArmed ? `Tap again to confirm closing ${complaint.referenceCode}` : 'Confirm Issue Resolved'}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={verifying}
                    onClick={() => setShowReopenBox(true)}
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Not Solved — Reopen</span>
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleReopenTicket} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="reopen-reason">
                      Why is this issue still unresolved?
                    </Label>
                    <Textarea
                      id="reopen-reason"
                      rows={2}
                      placeholder="e.g. Tested the projector today and HDMI still disconnects..."
                      value={verifyComment}
                      aria-invalid={Boolean(reopenError)}
                      aria-describedby={reopenError ? 'reopen-reason-error' : undefined}
                      onChange={(e) => {
                        setVerifyComment(e.target.value);
                        if (reopenError) setReopenError('');
                      }}
                    />
                    {reopenError && (
                      <p id="reopen-reason-error" role="alert" className="text-xs text-danger">
                        {reopenError}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="submit" disabled={verifying}>
                      {verifying ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>Submit &amp; Reopen Ticket</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={verifying}
                      onClick={() => {
                        setShowReopenBox(false);
                        setVerifyComment('');
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
            </section>
          ) : (
            user?.role === 'student' && (
              <div className="rounded-xl border border-border bg-surface-muted/45 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                {complaint.status === 'Pending' && (
                  <span>
                    <strong className="text-foreground">Next Step:</strong>{' '}
                    Campus Administration is reviewing this ticket and will
                    assign a technician shortly. You will receive an email once
                    assigned.
                  </span>
                )}
                {complaint.status === 'In Progress' && (
                  <span>
                    <strong className="text-foreground">In Progress:</strong>{' '}
                    {complaint.assignedStaffName
                      ? `${complaint.assignedStaffName} is working on this issue.`
                      : 'A maintenance technician is working on this issue.'}{' '}
                    Once completed, you will be asked here and by email to
                    confirm the fix.
                  </span>
                )}
                {complaint.status === 'Reopened' && (
                  <span>
                    <strong className="text-foreground">Reopened:</strong> Your
                    follow-up reason was sent to the assigned technician and
                    campus administration.
                  </span>
                )}
                {complaint.status === 'Resolved' && (
                  <span className="inline-flex items-center gap-1.5 text-foreground">
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0 text-[var(--status-resolved)]"
                      aria-hidden="true"
                    />
                    <span>
                      <strong>Verified &amp; Closed</strong> — Thank you for
                      confirming resolution.
                    </span>
                  </span>
                )}
              </div>
            )
          )}

          {/* Metadata Grid */}
          <dl className="grid gap-3 rounded-xl border border-border bg-surface-muted/40 p-3.5 text-xs sm:grid-cols-2 sm:p-4">
            <div className="flex min-w-0 items-start gap-2">
              <Tag
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <dt className="text-muted-foreground">Category</dt>
                <dd className="break-words font-medium text-foreground">
                  {complaint.category}
                </dd>
              </div>
            </div>
            <div className="flex min-w-0 items-start gap-2">
              <MapPin
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <dt className="text-muted-foreground">Location</dt>
                <dd className="break-words font-medium text-foreground">
                  {complaint.location}
                </dd>
              </div>
            </div>
            <div className="flex min-w-0 items-start gap-2">
              <User
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <dt className="text-muted-foreground">Submitted By</dt>
                <dd className="break-words font-medium text-foreground">
                  <span className="block">
                    {complaint.userName}
                    {complaint.userStudentId
                      ? ` (${complaint.userStudentId})`
                      : ''}
                  </span>
                  {complaint.userEmail && (
                    <a
                      href={`mailto:${encodeURIComponent(complaint.userEmail)}`}
                      className="mt-0.5 inline-flex items-center gap-1 text-xs font-normal text-brand hover:underline"
                    >
                      <Mail className="h-3 w-3" aria-hidden="true" />
                      {complaint.userEmail}
                    </a>
                  )}
                </dd>
              </div>
            </div>
            <div className="flex min-w-0 items-start gap-2">
              <Wrench
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <dt className="text-muted-foreground">Assigned Technician</dt>
                <dd className="break-words font-medium text-foreground">
                  {complaint.assignedStaffName ?? 'Awaiting assignment'}
                </dd>
              </div>
            </div>
            <div className="flex min-w-0 items-start gap-2 sm:col-span-2">
              <Calendar
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <dt className="text-muted-foreground">Description</dt>
                <dd className="mt-0.5 break-words whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                  {complaint.description}
                </dd>
              </div>
            </div>
          </dl>

          {/* Evidence Photo Gallery */}
          <AttachmentGallery attachments={attachments} />

          {/* Role-Scoped Action Panel (Staff or Admin only) */}
          {user && (user.role === 'admin' || user.role === 'staff') && (
            <ComplaintActionPanel
              key={`${complaint.id}-${complaint.status}-${complaint.priority}-${complaint.assignedStaffUid ?? ''}`}
              complaint={complaint}
              actorRole={user.role}
              staffDirectory={staffDirectory}
              onUpdateStatus={updateComplaintStatus}
              onUpdated={fetchUpdates}
            />
          )}

          {/* Append-Only Audit Timeline */}
          {updatesState.error && !loadingUpdates && (
            <p
              role="alert"
              className="rounded-lg border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-foreground"
            >
              Timeline could not be refreshed — showing the last loaded
              history. Close and reopen this ticket to retry.
            </p>
          )}
          <ComplaintTimeline
            updates={visibleUpdates}
            loading={loadingUpdates}
            showAudienceBadge={user?.role === 'admin' || user?.role === 'staff'}
          />

          {/* Staff/Admin Email Dispatch Audit */}
          {user && (user.role === 'admin' || user.role === 'staff') && (
            <div className="rounded-xl border border-border bg-subtle/40">
              <button
                type="button"
                onClick={async () => {
                  const nextOpen = !auditLogs.open;
                  if (
                    nextOpen &&
                    (auditLogs.complaintId !== complaint.id ||
                      auditLogs.items.length === 0) &&
                    !auditLogs.loading
                  ) {
                    setAuditLogs({
                      complaintId: complaint.id,
                      items: [],
                      open: true,
                      loading: true,
                    });
                    try {
                      const items = await loadComplaintNotificationLogs(
                        complaint.id
                      );
                      setAuditLogs({
                        complaintId: complaint.id,
                        items,
                        open: true,
                        loading: false,
                      });
                    } catch {
                      setAuditLogs({
                        complaintId: complaint.id,
                        items: [],
                        open: true,
                        loading: false,
                      });
                    }
                  } else {
                    setAuditLogs((prev) => ({ ...prev, open: nextOpen }));
                  }
                }}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-foreground"
              >
                <span className="inline-flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  Email Dispatch Audit
                </span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 text-muted-foreground transition-transform',
                    auditLogs.open && 'rotate-180'
                  )}
                  aria-hidden="true"
                />
              </button>
              {auditLogs.open && (
                <div className="border-t border-border px-4 py-3">
                  {auditLogs.loading ? (
                    <p className="text-xs text-muted-foreground">
                      Loading dispatch logs...
                    </p>
                  ) : auditLogs.items.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      {activeProviderId === 'local'
                        ? 'Demo mode: no emails are sent or recorded here. Live-backend dispatch audit appears in this panel.'
                        : 'No email notifications recorded for this ticket yet. Close and reopen this panel to retry.'}
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {auditLogs.items.map((log) => (
                        <li
                          key={log.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-[11px]"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">
                              {log.eventType} → {log.recipientEmail}
                            </p>
                            <p className="text-muted-foreground">
                              {formatDateTime(log.createdAt)} · {log.provider}
                              {log.errorMessage ? ` · ${log.errorMessage}` : ''}
                            </p>
                          </div>
                          <span
                            className={cn(
                              'rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold',
                              log.status === 'SENT'
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                : log.status === 'FAILED'
                                  ? 'bg-danger/10 text-danger'
                                  : 'bg-subtle text-muted-foreground'
                            )}
                          >
                            {log.status}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
