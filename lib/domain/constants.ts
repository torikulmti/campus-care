/**
 * Single source of truth for all campus domain enums and literals.
 * Imported by Drizzle pgEnum definitions, Zod validation schemas, and TypeScript types
 * so enum values are never duplicated across layers.
 */

export const USER_ROLES = ['student', 'staff', 'admin'] as const;

export const COMPLAINT_STATUSES = [
  'Pending',
  'In Progress',
  'Awaiting Verification',
  'Reopened',
  'Resolved',
] as const;

export const COMPLAINT_PRIORITIES = ['Low', 'Medium', 'High'] as const;

export const COMPLAINT_CATEGORIES = [
  'IT',
  'Electrical',
  'Plumbing',
  'Cleanliness',
  'Classrooms',
  'Safety',
] as const;

export const ATTACHMENT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const NOTIFICATION_STATUSES = ['SENT', 'FAILED', 'SKIPPED'] as const;

export const NOTIFICATION_EMAIL_TARGETS = [
  'login',
  'university',
  'both',
] as const;

export const NOTIFICATION_EVENTS = [
  'SUBMITTED',
  'ASSIGNED',
  'PROGRESS_UPDATED',
  'AWAITING_VERIFICATION',
  'VERIFIED_RESOLVED',
  'REOPENED',
] as const;

export const ADMIN_CLEANUP_SCOPES = [
  'demo-seed',
  'all-complaints',
  'non-admin-users',
  'wipe-test-data',
] as const;

export type AdminCleanupScope = (typeof ADMIN_CLEANUP_SCOPES)[number];
