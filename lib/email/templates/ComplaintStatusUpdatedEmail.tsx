import * as React from 'react';
import type { Complaint, ComplaintStatus } from '@/lib/domain/types';
import { CampusEmailShell, formatReporter } from './CampusEmailShell';

export type StatusUpdateAudience = 'student' | 'staff' | 'admin';

interface ComplaintStatusUpdatedEmailProps {
  complaint: Complaint;
  nextStatus: ComplaintStatus;
  actorName: string;
  comment?: string;
  audience: StatusUpdateAudience;
  appUrl: string;
}

function getCopyForTransition(props: ComplaintStatusUpdatedEmailProps): {
  eyebrow: string;
  heading: string;
  intro: string;
  ctaLabel: string;
  targetPath: string;
  noteTitle: string;
} {
  const { complaint, nextStatus, actorName, audience } = props;

  if (nextStatus === 'Awaiting Verification') {
    return {
      eyebrow: 'Verification Required',
      heading: 'Action required: Please verify your resolved issue',
      intro: `${actorName} marked your complaint as fixed. Please inspect the repair and open the portal to either confirm resolution or reopen the ticket if the problem persists.`,
      ctaLabel: 'Confirm or Reopen Ticket',
      targetPath: '/complaints',
      noteTitle: 'Technician Resolution Summary',
    };
  }

  if (nextStatus === 'Reopened') {
    return {
      eyebrow: 'Ticket Reopened',
      heading: 'Student reopened ticket — further action needed',
      intro: `${complaint.userName} reported that the issue is not resolved yet and reopened ${complaint.referenceCode}. Please review their feedback and follow up.`,
      ctaLabel: audience === 'staff' ? 'Open Assigned Queue' : 'Inspect in Operations',
      targetPath: audience === 'staff' ? '/assigned' : '/manage',
      noteTitle: 'Student Reopen Reason',
    };
  }

  if (nextStatus === 'Resolved') {
    if (audience === 'student') {
      return {
        eyebrow: 'Ticket Closed',
        heading: 'Your problem has been resolved',
        intro: `Your campus service request (${complaint.referenceCode}) is now marked Resolved and closed. Thank you for helping keep Rabindra Maitree University running smoothly.`,
        ctaLabel: 'View Closed Ticket',
        targetPath: '/complaints',
        noteTitle: 'Closing Note',
      };
    }

    return {
      eyebrow: 'Resolution Confirmed',
      heading: 'Complaint verified and closed',
      intro: `${actorName} confirmed that ${complaint.referenceCode} (${complaint.title}) is resolved. The ticket is now archived as Resolved.`,
      ctaLabel: audience === 'staff' ? 'View Assigned Queue' : 'View in Operations',
      targetPath: audience === 'staff' ? '/assigned' : '/manage',
      noteTitle: 'Closing Feedback',
    };
  }

  return {
    eyebrow: 'Status Update',
    heading: `Your complaint is now ${nextStatus}`,
    intro: complaint.assignedStaffName
      ? `${actorName} updated your ticket (${complaint.referenceCode}). Assigned technician: ${complaint.assignedStaffName}.`
      : `${actorName} posted a progress update on your complaint (${complaint.referenceCode}).`,
    ctaLabel: 'View Live Timeline',
    targetPath: '/complaints',
    noteTitle: 'Update Note',
  };
}

export function ComplaintStatusUpdatedEmail(
  props: ComplaintStatusUpdatedEmailProps
) {
  const { complaint, nextStatus, comment, appUrl } = props;
  const copy = getCopyForTransition(props);
  const href = `${appUrl.replace(/\/$/, '')}${copy.targetPath}?ref=${encodeURIComponent(complaint.referenceCode)}`;

  return (
    <CampusEmailShell
      previewText={`${complaint.referenceCode}: ${copy.heading}`}
      eyebrow={copy.eyebrow}
      heading={copy.heading}
      intro={copy.intro}
      referenceCode={complaint.referenceCode}
      status={nextStatus}
      priority={complaint.priority}
      metaRows={[
        { label: 'Issue Title', value: complaint.title },
        { label: 'Category', value: complaint.category },
        { label: 'Location', value: complaint.location },
        {
          label: 'Assigned Staff',
          value: complaint.assignedStaffName || 'Pending assignment',
        },
        {
          label: 'Submitted By',
          value: formatReporter(complaint),
        },
      ]}
      noteTitle={copy.noteTitle}
      noteBody={comment}
      ctaLabel={copy.ctaLabel}
      ctaHref={href}
    />
  );
}
