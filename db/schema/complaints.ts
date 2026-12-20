import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import {
  complaintCategoryEnum,
  complaintPriorityEnum,
  complaintStatusEnum,
  userRoleEnum,
} from './enums';
import { users } from './users';

export const complaints = pgTable(
  'complaints',
  {
    id: text('id').primaryKey(),
    referenceCode: text('reference_code').notNull().unique(),
    userId: text('user_id')
      .notNull()
      .references(() => users.uid, {
        onUpdate: 'cascade',
        onDelete: 'restrict',
      }),
    userName: text('user_name').notNull(),
    userEmail: text('user_email').notNull(),
    userStudentId: text('user_student_id'),
    title: text('title').notNull(),
    description: text('description').notNull(),
    category: complaintCategoryEnum('category').notNull(),
    location: text('location').notNull(),
    priority: complaintPriorityEnum('priority').notNull().default('Medium'),
    status: complaintStatusEnum('status').notNull().default('Pending'),
    assignedStaffUid: text('assigned_staff_uid').references(() => users.uid, {
      onUpdate: 'cascade',
      onDelete: 'set null',
    }),
    assignedStaffName: text('assigned_staff_name'),
    reopenedCount: integer('reopened_count').notNull().default(0),
    resolvedAt: timestamp('resolved_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('complaints_user_idx').on(table.userId, table.createdAt),
    index('complaints_staff_idx').on(table.assignedStaffUid, table.createdAt),
    index('complaints_status_category_idx').on(table.status, table.category),
  ]
);

export const complaintAttachments = pgTable(
  'complaint_attachments',
  {
    id: text('id').primaryKey(),
    complaintId: text('complaint_id')
      .notNull()
      .references(() => complaints.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeKb: integer('size_kb').notNull(),
    width: integer('width'),
    height: integer('height'),
    dataUrl: text('data_url'),
    url: text('url'),
    pathname: text('pathname'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (table) => [index('complaint_attachments_cmp_idx').on(table.complaintId)]
);

export const complaintUpdates = pgTable(
  'complaint_updates',
  {
    id: text('id').primaryKey(),
    complaintId: text('complaint_id')
      .notNull()
      .references(() => complaints.id, { onDelete: 'cascade' }),
    status: complaintStatusEnum('status').notNull(),
    comment: text('comment').notNull(),
    isInternal: boolean('is_internal').notNull().default(false),
    updatedByUid: text('updated_by_uid').notNull(),
    updatedByName: text('updated_by_name').notNull(),
    updatedByRole: userRoleEnum('updated_by_role').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('complaint_updates_cmp_created_idx').on(
      table.complaintId,
      table.createdAt
    ),
  ]
);

export type ComplaintRow = typeof complaints.$inferSelect;
export type NewComplaintRow = typeof complaints.$inferInsert;
export type ComplaintAttachmentRow = typeof complaintAttachments.$inferSelect;
export type ComplaintUpdateRow = typeof complaintUpdates.$inferSelect;
