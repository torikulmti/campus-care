import type * as React from 'react';
import { getServerAppConfig } from '@/config/app.config';
import { getDb } from '@/db';
import { notificationLogs } from '@/db/schema';
import { getEmailAdapter } from '@/lib/adapters/email/email-registry';
import type {
  Complaint,
  NotificationEventType,
  StaffDirectoryMember,
  UserProfile,
  UserRole,
} from '@/lib/domain/types';
import { renderEmailTemplate } from '@/lib/email/render';
import { ComplaintStatusUpdatedEmail } from '@/lib/email/templates/ComplaintStatusUpdatedEmail';
import { ComplaintSubmittedAdminEmail } from '@/lib/email/templates/ComplaintSubmittedAdminEmail';
import { ComplaintSubmittedStudentEmail } from '@/lib/email/templates/ComplaintSubmittedStudentEmail';
import { StaffAssignedEmail } from '@/lib/email/templates/StaffAssignedEmail';
import { StaffInviteEmail as StaffInviteEmailTemplate } from '@/lib/email/templates/StaffInviteEmail';
import {
  findUserNotificationEmailsByUid,
  isSyntheticDemoEmail,
  listAdminRecipientEmails,
} from '@/lib/server/repositories/user.repository';

interface DispatchJob {
  complaintId: string;
  eventType: NotificationEventType;
  recipientEmail: string;
  recipientRole: UserRole;
  subject: string;
  template: React.ReactElement;
}

function isDeliverableEmail(email: string | null | undefined): email is string {
  if (!email) return false;
  const trimmed = email.trim().toLowerCase();
  if (!trimmed.includes('@')) return false;
  return !isSyntheticDemoEmail(trimmed);
}

async function resolveStudentRecipients(complaint: Complaint): Promise<string[]> {
  const fromProfile = await findUserNotificationEmailsByUid(complaint.userId);
  if (fromProfile.length > 0) {
    return fromProfile;
  }
  return isDeliverableEmail(complaint.userEmail) ? [complaint.userEmail] : [];
}

async function sendAndRecord(
  job: DispatchJob
): Promise<'SENT' | 'FAILED' | 'SKIPPED'> {
  const db = getDb();
  const adapter = getEmailAdapter();

  if (!isDeliverableEmail(job.recipientEmail)) {
    await db.insert(notificationLogs).values({
      id: `ntf-${crypto.randomUUID()}`,
      complaintId: job.complaintId,
      eventType: job.eventType,
      recipientEmail: job.recipientEmail || 'unknown',
      recipientRole: job.recipientRole,
      subject: job.subject,
      status: 'SKIPPED',
      provider: adapter.providerId,
      errorMessage: 'Skipped non-deliverable demo domain address.',
    });
    return 'SKIPPED';
  }

  try {
    const { html, text } = await renderEmailTemplate(job.template);
    const result = await adapter.send({
      to: job.recipientEmail,
      subject: job.subject,
      html,
      text,
    });

    await db.insert(notificationLogs).values({
      id: `ntf-${crypto.randomUUID()}`,
      complaintId: job.complaintId,
      eventType: job.eventType,
      recipientEmail: job.recipientEmail,
      recipientRole: job.recipientRole,
      subject: job.subject,
      status: 'SENT',
      provider: result.provider,
      messageId: result.messageId,
    });
    return 'SENT';
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(
      `[EmailDispatch] Failed (${job.eventType} -> ${job.recipientEmail}):`,
      message
    );
    await db
      .insert(notificationLogs)
      .values({
        id: `ntf-${crypto.randomUUID()}`,
        complaintId: job.complaintId,
        eventType: job.eventType,
        recipientEmail: job.recipientEmail,
        recipientRole: job.recipientRole,
        subject: job.subject,
        status: 'FAILED',
        provider: adapter.providerId,
        errorMessage: message.slice(0, 500),
      })
      .catch(() => undefined);
    return 'FAILED';
  }
}

export interface DispatchSummary {
  sent: number;
  failed: number;
  skipped: number;
}

async function summarizeOutcomes(
  jobs: DispatchJob[]
): Promise<DispatchSummary> {
  const outcomes = await Promise.allSettled(jobs.map(sendAndRecord));
  const summary: DispatchSummary = { sent: 0, failed: 0, skipped: 0 };
  for (const outcome of outcomes) {
    if (outcome.status === 'fulfilled') {
      if (outcome.value === 'SENT') summary.sent += 1;
      else if (outcome.value === 'SKIPPED') summary.skipped += 1;
      else summary.failed += 1;
    } else {
      summary.failed += 1;
    }
  }
  return summary;
}

export async function dispatchSubmittedEmails(
  complaint: Complaint
): Promise<DispatchSummary> {
  const { appUrl } = getServerAppConfig();
  const [studentEmails, adminEmails] = await Promise.all([
    resolveStudentRecipients(complaint),
    listAdminRecipientEmails(),
  ]);

  const jobs: DispatchJob[] = [
    ...studentEmails.map((email) => ({
      complaintId: complaint.id,
      eventType: 'SUBMITTED' as const,
      recipientEmail: email,
      recipientRole: 'student' as const,
      subject: `[${complaint.referenceCode}] Your problem has been successfully submitted`,
      template: ComplaintSubmittedStudentEmail({ complaint, appUrl }),
    })),
    ...adminEmails.map((email) => ({
      complaintId: complaint.id,
      eventType: 'SUBMITTED' as const,
      recipientEmail: email,
      recipientRole: 'admin' as const,
      subject: `[${complaint.referenceCode}] New ${complaint.priority} ${complaint.category} Complaint — Triage Required`,
      template: ComplaintSubmittedAdminEmail({ complaint, appUrl }),
    })),
  ];

  return summarizeOutcomes(jobs);
}

export function resolveInternalNoteAudiences(params: {
  isInternal: boolean;
  staffAssignedChanged: boolean;
}): Array<'staff' | 'admin'> {
  return params.isInternal && !params.staffAssignedChanged
    ? ['staff', 'admin']
    : [];
}

export async function dispatchMutationEmails(params: {
  complaint: Complaint;
  actor: UserProfile;
  comment: string;
  isInternal: boolean;
  previousStaffUid?: string;
}): Promise<DispatchSummary> {
  const { complaint, actor, comment, isInternal, previousStaffUid } = params;
  const { appUrl } = getServerAppConfig();
  const jobs: DispatchJob[] = [];

  const staffAssignedChanged =
    Boolean(complaint.assignedStaffUid) &&
    complaint.assignedStaffUid !== previousStaffUid;

  // 1. Newly assigned (or reassigned) Staff technician
  if (staffAssignedChanged && complaint.assignedStaffUid) {
    const staffEmails = await findUserNotificationEmailsByUid(
      complaint.assignedStaffUid
    );
    for (const staffEmail of staffEmails) {
      jobs.push({
        complaintId: complaint.id,
        eventType: 'ASSIGNED',
        recipientEmail: staffEmail,
        recipientRole: 'staff',
        subject: `[${complaint.referenceCode}] New Maintenance Ticket Assigned to You`,
        template: StaffAssignedEmail({
          complaint,
          assignedByName: actor.name,
          adminNote: comment,
          appUrl,
        }),
      });
    }
  }

  const internalAudiences = resolveInternalNoteAudiences({
    isInternal,
    staffAssignedChanged,
  });

  if (internalAudiences.includes('staff') && complaint.assignedStaffUid) {
    const staffEmails = await findUserNotificationEmailsByUid(
      complaint.assignedStaffUid
    );
    for (const staffEmail of staffEmails) {
      jobs.push({
        complaintId: complaint.id,
        eventType: 'PROGRESS_UPDATED',
        recipientEmail: staffEmail,
        recipientRole: 'staff',
        subject: `[${complaint.referenceCode}] Internal update on assigned ticket`,
        template: ComplaintStatusUpdatedEmail({
          complaint,
          nextStatus: complaint.status,
          actorName: actor.name,
          comment,
          audience: 'staff',
          appUrl,
        }),
      });
    }
  }

  if (internalAudiences.includes('admin')) {
    const adminEmails = await listAdminRecipientEmails();
    for (const email of adminEmails) {
      jobs.push({
        complaintId: complaint.id,
        eventType: 'PROGRESS_UPDATED',
        recipientEmail: email,
        recipientRole: 'admin',
        subject: `[${complaint.referenceCode}] Internal note added — ${complaint.status}`,
        template: ComplaintStatusUpdatedEmail({
          complaint,
          nextStatus: complaint.status,
          actorName: actor.name,
          comment,
          audience: 'admin',
          appUrl,
        }),
      });
    }
  }

  // 2. Student notifications (NEVER send internal-only notes to students)
  const studentEmails = await resolveStudentRecipients(complaint);
  if (complaint.status === 'Awaiting Verification') {
    for (const studentEmail of studentEmails) {
      jobs.push({
        complaintId: complaint.id,
        eventType: 'AWAITING_VERIFICATION',
        recipientEmail: studentEmail,
        recipientRole: 'student',
        subject: `[${complaint.referenceCode}] Action Required: Please verify your resolved issue`,
        template: ComplaintStatusUpdatedEmail({
          complaint,
          nextStatus: 'Awaiting Verification',
          actorName: actor.name,
          comment,
          audience: 'student',
          appUrl,
        }),
      });
    }
  } else if (complaint.status === 'Resolved') {
    for (const studentEmail of studentEmails) {
      jobs.push({
        complaintId: complaint.id,
        eventType: 'VERIFIED_RESOLVED',
        recipientEmail: studentEmail,
        recipientRole: 'student',
        subject: `[${complaint.referenceCode}] Your problem has been resolved`,
        template: ComplaintStatusUpdatedEmail({
          complaint,
          nextStatus: 'Resolved',
          actorName: actor.name,
          comment: isInternal ? undefined : comment,
          audience: 'student',
          appUrl,
        }),
      });
    }

    const adminEmails = await listAdminRecipientEmails();
    for (const email of adminEmails) {
      jobs.push({
        complaintId: complaint.id,
        eventType: 'VERIFIED_RESOLVED',
        recipientEmail: email,
        recipientRole: 'admin',
        subject: `[${complaint.referenceCode}] Complaint Resolved & Closed`,
        template: ComplaintStatusUpdatedEmail({
          complaint,
          nextStatus: 'Resolved',
          actorName: actor.name,
          comment,
          audience: 'admin',
          appUrl,
        }),
      });
    }
  } else if (staffAssignedChanged || !isInternal) {
    for (const studentEmail of studentEmails) {
      jobs.push({
        complaintId: complaint.id,
        eventType: staffAssignedChanged ? 'ASSIGNED' : 'PROGRESS_UPDATED',
        recipientEmail: studentEmail,
        recipientRole: 'student',
        subject: staffAssignedChanged
          ? `[${complaint.referenceCode}] Technician assigned — ${complaint.status}`
          : `[${complaint.referenceCode}] Progress update on your complaint`,
        template: ComplaintStatusUpdatedEmail({
          complaint,
          nextStatus: complaint.status,
          actorName: actor.name,
          comment: isInternal
            ? 'Your complaint has been assigned to a maintenance technician.'
            : comment,
          audience: 'student',
          appUrl,
        }),
      });
    }
  }

  return summarizeOutcomes(jobs);
}

export async function dispatchStudentVerificationEmails(params: {
  complaint: Complaint;
  action: 'confirm' | 'reopen';
  studentName: string;
  comment?: string;
}): Promise<DispatchSummary> {
  const { complaint, action, studentName, comment } = params;
  const { appUrl } = getServerAppConfig();
  const jobs: DispatchJob[] = [];

  const [adminEmails, staffEmails] = await Promise.all([
    listAdminRecipientEmails(),
    complaint.assignedStaffUid
      ? findUserNotificationEmailsByUid(complaint.assignedStaffUid)
      : Promise.resolve([]),
  ]);

  const isConfirm = action === 'confirm';
  const nextStatus = isConfirm ? 'Resolved' : 'Reopened';
  const eventType = isConfirm ? 'VERIFIED_RESOLVED' : 'REOPENED';
  const subject = isConfirm
    ? `[${complaint.referenceCode}] Student Confirmed Resolution — Ticket Closed`
    : `[${complaint.referenceCode}] Ticket Reopened by Student — Action Needed`;

  for (const staffEmail of staffEmails) {
    jobs.push({
      complaintId: complaint.id,
      eventType,
      recipientEmail: staffEmail,
      recipientRole: 'staff',
      subject,
      template: ComplaintStatusUpdatedEmail({
        complaint,
        nextStatus,
        actorName: studentName,
        comment,
        audience: 'staff',
        appUrl,
      }),
    });
  }

  for (const email of adminEmails) {
    jobs.push({
      complaintId: complaint.id,
      eventType,
      recipientEmail: email,
      recipientRole: 'admin',
      subject,
      template: ComplaintStatusUpdatedEmail({
        complaint,
        nextStatus,
        actorName: studentName,
        comment,
        audience: 'admin',
        appUrl,
      }),
    });
  }

  return summarizeOutcomes(jobs);
}


export interface StaffInviteEmailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export async function buildStaffInviteEmail(
  member: StaffDirectoryMember,
  appUrl: string
): Promise<StaffInviteEmailPayload> {
  const { html, text } = await renderEmailTemplate(
    StaffInviteEmailTemplate({ member, appUrl })
  );
  return {
    to: member.email,
    subject: "You're invited to the Smart Campus staff portal",
    html,
    text,
  };
}

export async function dispatchStaffInviteEmail(
  member: StaffDirectoryMember
): Promise<boolean> {
  if (!isDeliverableEmail(member.email)) {
    return false;
  }
  try {
    const { appUrl } = getServerAppConfig();
    const invite = await buildStaffInviteEmail(member, appUrl);
    const result = await getEmailAdapter().send(invite);
    console.info(
      `[EmailDispatch] Staff invite sent to ${invite.to} (messageId=${result.messageId})`
    );
    return true;
  } catch (err) {
    console.error(
      `[EmailDispatch] Staff invite failed for ${member.email}:`,
      err instanceof Error ? err.message : String(err)
    );
    return false;
  }
}
