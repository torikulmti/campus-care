import type {
  Complaint,
  ComplaintAttachment,
  ComplaintStatus,
  NotificationEmailTarget,
} from './types';

export function resolveNotificationEmails(user: {
  email: string;
  universityEmail?: string | null;
  notificationChannel?: NotificationEmailTarget;
}): string[] {
  const login = user.email.trim().toLowerCase();
  const uni = user.universityEmail?.trim().toLowerCase() || '';
  const channel = user.notificationChannel ?? 'login';

  if (channel === 'university' && uni) {
    return [uni];
  }
  if (channel === 'both' && uni && uni !== login) {
    return [login, uni];
  }
  return login ? [login] : [];
}

export function generateReferenceCode(
  date = new Date(),
  sequence = Math.floor(1000 + Math.random() * 9000)
): string {
  const year = date.getFullYear();
  const padded = String(Math.abs(Math.floor(sequence)) % 10000).padStart(
    4,
    '0'
  );
  return `RMU-${year}-${padded}`;
}

export function getStatusStepIndex(status: ComplaintStatus): number {
  switch (status) {
    case 'Pending':
      return 0;
    case 'In Progress':
    case 'Reopened':
      return 1;
    case 'Awaiting Verification':
      return 2;
    case 'Resolved':
      return 3;
  }
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function normalizeComplaintAttachments(
  complaint: Pick<
    Complaint,
    'id' | 'attachments' | 'attachmentDataUrl' | 'attachmentName'
  >
): ComplaintAttachment[] {
  if (Array.isArray(complaint.attachments) && complaint.attachments.length > 0) {
    return complaint.attachments;
  }
  if (complaint.attachmentDataUrl) {
    const sizeKb = Math.max(
      1,
      Math.round((complaint.attachmentDataUrl.length * 3) / 4 / 1024)
    );
    return [
      {
        id: `${complaint.id}-legacy-1`,
        name: complaint.attachmentName || 'evidence-photo.jpg',
        mimeType: 'image/jpeg',
        sizeKb,
        dataUrl: complaint.attachmentDataUrl,
      },
    ];
  }
  return [];
}

/**
 * Escapes CSV fields safely (including spreadsheet formula-injection protection).
 */
export function escapeCsvCell(value: string | number | undefined): string {
  const raw = String(value ?? '');
  const trimmed = raw.trimStart();
  const safe =
    trimmed.startsWith('=') ||
    trimmed.startsWith('+') ||
    trimmed.startsWith('-') ||
    trimmed.startsWith('@')
      ? `'${raw}`
      : raw;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function serializeComplaintsToCsv(complaints: Complaint[]): string {
  const headers = [
    'Reference',
    'Title',
    'Category',
    'Location',
    'Priority',
    'Status',
    'Assigned Staff',
    'Submitted By',
    'Student ID',
    'Attachments',
    'Submitted At',
    'Last Updated',
  ];

  const rows = complaints.map((item) => {
    const attachmentCount = normalizeComplaintAttachments(item).length;
    return [
      item.referenceCode,
      item.title,
      item.category,
      item.location,
      item.priority,
      item.status,
      item.assignedStaffName ?? 'Unassigned',
      item.userName,
      item.userStudentId ?? '',
      attachmentCount,
      item.createdAt,
      item.updatedAt,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}
