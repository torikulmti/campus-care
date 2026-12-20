import * as React from 'react';
import type { Complaint } from '@/lib/domain/types';
import { CampusEmailShell, formatReporter } from './CampusEmailShell';

interface ComplaintSubmittedAdminEmailProps {
  complaint: Complaint;
  appUrl: string;
}

export function ComplaintSubmittedAdminEmail({
  complaint,
  appUrl,
}: ComplaintSubmittedAdminEmailProps) {
  const manageUrl = `${appUrl.replace(/\/$/, '')}/manage?ref=${encodeURIComponent(complaint.referenceCode)}`;

  return (
    <CampusEmailShell
      previewText={`New ${complaint.priority} priority ${complaint.category} complaint (${complaint.referenceCode}) awaiting staff assignment.`}
      eyebrow="Administrator Triage Alert"
      heading="New campus complaint requires triage"
      intro={`${complaint.userName} submitted a new ${complaint.category} issue at ${complaint.location}. Review the ticket and assign an appropriate maintenance technician.`}
      referenceCode={complaint.referenceCode}
      status={complaint.status}
      priority={complaint.priority}
      metaRows={[
        { label: 'Issue Title', value: complaint.title },
        { label: 'Category', value: complaint.category },
        { label: 'Location', value: complaint.location },
        {
          label: 'Reporter',
          value: formatReporter(complaint),
        },
      ]}
      noteTitle="Problem Description"
      noteBody={complaint.description}
      ctaLabel="Review & Assign Staff"
      ctaHref={manageUrl}
    />
  );
}
