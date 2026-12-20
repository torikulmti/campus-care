import { relations } from 'drizzle-orm';
import {
  complaintAttachments,
  complaints,
  complaintUpdates,
} from './complaints';
import { notificationLogs } from './notifications';
import { users } from './users';

export * from './enums';
export * from './users';
export * from './complaints';
export * from './notifications';

export const usersRelations = relations(users, ({ many }) => ({
  submittedComplaints: many(complaints, { relationName: 'submittedBy' }),
  assignedComplaints: many(complaints, { relationName: 'assignedStaff' }),
}));

export const complaintsRelations = relations(complaints, ({ one, many }) => ({
  reporter: one(users, {
    fields: [complaints.userId],
    references: [users.uid],
    relationName: 'submittedBy',
  }),
  assignedStaff: one(users, {
    fields: [complaints.assignedStaffUid],
    references: [users.uid],
    relationName: 'assignedStaff',
  }),
  attachments: many(complaintAttachments),
  updates: many(complaintUpdates),
  notificationLogs: many(notificationLogs),
}));

export const complaintAttachmentsRelations = relations(
  complaintAttachments,
  ({ one }) => ({
    complaint: one(complaints, {
      fields: [complaintAttachments.complaintId],
      references: [complaints.id],
    }),
  })
);

export const complaintUpdatesRelations = relations(
  complaintUpdates,
  ({ one }) => ({
    complaint: one(complaints, {
      fields: [complaintUpdates.complaintId],
      references: [complaints.id],
    }),
  })
);

export const notificationLogsRelations = relations(
  notificationLogs,
  ({ one }) => ({
    complaint: one(complaints, {
      fields: [notificationLogs.complaintId],
      references: [complaints.id],
    }),
  })
);
