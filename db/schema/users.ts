import { boolean, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import type { ComplaintCategory } from '@/lib/domain/types';
import { notificationEmailTargetEnum, userRoleEnum } from './enums';

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  universityEmail: text('university_email'),
  notificationChannel: notificationEmailTargetEnum('notification_channel')
    .notNull()
    .default('login'),
  role: userRoleEnum('role').notNull().default('student'),
  studentId: text('student_id'),
  department: text('department'),
  specialty: jsonb('specialty')
    .$type<ComplaintCategory[]>()
    .notNull()
    .default([]),
  photoUrl: text('photo_url'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .defaultNow(),
});

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
