import { index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { complaints } from './complaints';
import {
  notificationEventEnum,
  notificationStatusEnum,
  userRoleEnum,
} from './enums';

export const notificationLogs = pgTable(
  'notification_logs',
  {
    id: text('id').primaryKey(),
    complaintId: text('complaint_id')
      .notNull()
      .references(() => complaints.id, { onDelete: 'cascade' }),
    eventType: notificationEventEnum('event_type').notNull(),
    recipientEmail: text('recipient_email').notNull(),
    recipientRole: userRoleEnum('recipient_role').notNull(),
    subject: text('subject').notNull(),
    status: notificationStatusEnum('status').notNull(),
    provider: text('provider').notNull(),
    messageId: text('message_id'),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('notification_logs_cmp_idx').on(table.complaintId, table.createdAt),
  ]
);

export type NotificationLogRow = typeof notificationLogs.$inferSelect;
