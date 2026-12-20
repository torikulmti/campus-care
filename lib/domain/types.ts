import type {
  ATTACHMENT_MIME_TYPES,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  NOTIFICATION_EMAIL_TARGETS,
  NOTIFICATION_EVENTS,
  NOTIFICATION_STATUSES,
  USER_ROLES,
} from './constants';

export type UserRole = (typeof USER_ROLES)[number];

export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export type ComplaintPriority = (typeof COMPLAINT_PRIORITIES)[number];

export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];

export type AttachmentMimeType = (typeof ATTACHMENT_MIME_TYPES)[number];

export type NotificationEmailTarget =
  (typeof NOTIFICATION_EMAIL_TARGETS)[number];

export type NotificationDeliveryStatus =
  (typeof NOTIFICATION_STATUSES)[number];

export type NotificationEventType = (typeof NOTIFICATION_EVENTS)[number];

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  universityEmail?: string;
  notificationChannel?: NotificationEmailTarget;
  role: UserRole;
  studentId?: string;
  department?: string;
  specialty?: ComplaintCategory[];
  photoURL?: string;
  createdAt: string;
}

export interface StaffDirectoryMember {
  uid: string;
  name: string;
  email: string;
  department: string;
  specialty: ComplaintCategory[];
}

export interface ComplaintAttachment {
  id: string;
  name: string;
  mimeType: AttachmentMimeType;
  sizeKb: number;
  width?: number;
  height?: number;
  dataUrl?: string;
  url?: string;
  pathname?: string;
}

export interface Complaint {
  id: string;
  referenceCode: string;
  userId: string;
  userName: string;
  userEmail: string;
  userStudentId?: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  location: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  assignedStaffUid?: string;
  assignedStaffName?: string;
  reopenedCount?: number;
  resolvedAt?: string;
  attachments?: ComplaintAttachment[];
  /** Legacy single-attachment fallback for previously saved records */
  attachmentDataUrl?: string;
  attachmentName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ComplaintUpdate {
  id: string;
  complaintId: string;
  status: ComplaintStatus;
  comment: string;
  isInternal?: boolean;
  updatedByUid: string;
  updatedByName: string;
  updatedByRole: UserRole;
  createdAt: string;
}

export interface NotificationLogEntry {
  id: string;
  complaintId: string;
  eventType: NotificationEventType;
  recipientEmail: string;
  recipientRole: UserRole;
  subject: string;
  status: NotificationDeliveryStatus;
  provider: string;
  errorMessage?: string;
  createdAt: string;
}

export interface CategoryDefinition {
  id: ComplaintCategory;
  name: ComplaintCategory;
  description: string;
  department: string;
}

export interface DashboardMetrics {
  total: number;
  pending: number;
  inProgress: number;
  awaitingVerification: number;
  reopened: number;
  resolved: number;
  resolutionRate: number;
  unassignedCount: number;
}

export interface CategoryBreakdownItem {
  category: ComplaintCategory;
  count: number;
  percentage: number;
  color: string;
}

export interface DepartmentMetricItem {
  category: ComplaintCategory;
  department: string;
  total: number;
  pending: number;
  inProgress: number;
  resolved: number;
  highPriorityOpen: number;
  resolutionRate: number;
}

export interface StaffWorkloadItem {
  staffUid: string;
  staffName: string;
  department: string;
  assignedTotal: number;
  pending: number;
  inProgress: number;
  resolved: number;
  completionRate: number;
}

export interface RoleAccessMatrixRow {
  capability: string;
  scope: string;
  student: boolean;
  staff: boolean;
  admin: boolean;
}

export interface ComplaintFilterOptions {
  search?: string;
  category?: ComplaintCategory | 'All';
  status?: ComplaintStatus | 'All';
  priority?: ComplaintPriority | 'All';
  assignment?: 'All' | 'Assigned' | 'Unassigned';
  sortBy?: 'newest' | 'oldest' | 'priority';
}
