import * as React from 'react';
import type { Complaint } from '@/lib/domain/types';
import { CampusEmailShell, formatReporter } from './CampusEmailShell';

interface StaffAssignedEmailProps {
  complaint: Complaint;
  assignedByName: string;
  adminNote: string;
  appUrl: string;
}

export function StaffAssignedEmail({
  complaint,
  assignedByName,
  adminNote,
  appUrl,
}: StaffAssignedEmailProps) {
  const queueUrl = `${appUrl.replace(/\/$/, '')}/assigned?ref=${encodeURIComponent(complaint.referenceCode)}`;

  return (
    <CampusEmailShell
      previewText={`Assigned to you: ${complaint.title} (${complaint.referenceCode}) at ${complaint.location}.`}
      eyebrow="Technician Dispatch"
      heading="New maintenance ticket assigned to you"
      intro={`${assignedByName} assigned this ticket to ${complaint.assignedStaffName || 'you'}. The student who reported it is listed below with their student ID and email so you can reach them directly if needed.`}
      nextSteps={[
        'Open your Assigned Queue and review the ticket details',
        'Contact the student at their email if you need access or clarification',
        `Inspect and repair at ${complaint.location}`,
        'Post repair progress, then mark Awaiting Verification once fixed',
      ]}
      referenceCode={complaint.referenceCode}
      status={complaint.status}
      priority={complaint.priority}
      metaRows={[
        { label: 'Issue Title', value: complaint.title },
        { label: 'Category', value: complaint.category },
        { label: 'Location', value: complaint.location },
        {
          label: 'Submitted By',
          value: formatReporter(complaint),
        },
      ]}
      noteTitle="Admin Triage Note"
      noteBody={adminNote}
      ctaLabel="Open Assigned Queue"
      ctaHref={queueUrl}
    />
  );
}
