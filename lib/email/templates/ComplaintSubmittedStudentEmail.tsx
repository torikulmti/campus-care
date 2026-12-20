import * as React from 'react';
import type { Complaint } from '@/lib/domain/types';
import { CampusEmailShell, formatReporter } from './CampusEmailShell';

interface ComplaintSubmittedStudentEmailProps {
  complaint: Complaint;
  appUrl: string;
}

export function ComplaintSubmittedStudentEmail({
  complaint,
  appUrl,
}: ComplaintSubmittedStudentEmailProps) {
  const trackUrl = `${appUrl.replace(/\/$/, '')}/complaints?ref=${encodeURIComponent(complaint.referenceCode)}`;

  return (
    <CampusEmailShell
      previewText={`Your problem has been successfully submitted (${complaint.referenceCode}).`}
      eyebrow="Submission Confirmation"
      heading="Your problem has been successfully submitted"
      intro={`Hi ${complaint.userName}, we have logged your campus issue and notified Campus Operations for triage. Once a technician finishes the repair, you will be asked to confirm whether the issue is resolved.`}
      referenceCode={complaint.referenceCode}
      status={complaint.status}
      priority={complaint.priority}
      metaRows={[
        { label: 'Issue Title', value: complaint.title },
        { label: 'Category', value: complaint.category },
        { label: 'Location', value: complaint.location },
        { label: 'Submitted By', value: formatReporter(complaint) },
      ]}
      noteTitle="Your Reported Details"
      noteBody={complaint.description}
      ctaLabel="Track Ticket Progress"
      ctaHref={trackUrl}
      footerHint="You will receive updates when a technician is assigned, when progress is posted, and when your confirmation is needed."
    />
  );
}
