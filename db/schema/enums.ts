import { pgEnum } from 'drizzle-orm/pg-core';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  NOTIFICATION_EMAIL_TARGETS,
  NOTIFICATION_EVENTS,
  NOTIFICATION_STATUSES,
  USER_ROLES,
} from '@/lib/domain/constants';

export const userRoleEnum = pgEnum('user_role', USER_ROLES);

export const complaintStatusEnum = pgEnum(
  'complaint_status',
  COMPLAINT_STATUSES
);

export const complaintPriorityEnum = pgEnum(
  'complaint_priority',
  COMPLAINT_PRIORITIES
);

export const complaintCategoryEnum = pgEnum(
  'complaint_category',
  COMPLAINT_CATEGORIES
);

export const notificationEmailTargetEnum = pgEnum(
  'notification_email_target',
  NOTIFICATION_EMAIL_TARGETS
);

export const notificationStatusEnum = pgEnum(
  'notification_status',
  NOTIFICATION_STATUSES
);

export const notificationEventEnum = pgEnum(
  'notification_event',
  NOTIFICATION_EVENTS
);
