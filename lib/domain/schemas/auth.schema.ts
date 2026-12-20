import { z } from 'zod';
import {
  ADMIN_CLEANUP_SCOPES,
  NOTIFICATION_EMAIL_TARGETS,
} from '../constants';
import { complaintCategorySchema } from './complaint.schema';

export const notificationChannelSchema = z.enum(NOTIFICATION_EMAIL_TARGETS);

export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(80, 'Full name must be 80 characters or fewer.'),
    studentId: z
      .string()
      .trim()
      .max(32, 'ID must be 32 characters or fewer.')
      .optional(),
    department: z
      .string()
      .trim()
      .max(80, 'Department must be 80 characters or fewer.')
      .optional(),
    universityEmail: z
      .string()
      .trim()
      .max(120, 'Email must be 120 characters or fewer.')
      .refine(
        (val) => val === '' || z.string().email().safeParse(val).success,
        'Enter a valid university or working email address.'
      )
      .optional(),
    notificationChannel: notificationChannelSchema.optional().default('login'),
  })
  .superRefine((data, ctx) => {
    const hasUniEmail = Boolean(data.universityEmail?.trim());
    if (data.notificationChannel === 'university' && !hasUniEmail) {
      ctx.addIssue({
        code: 'custom',
        path: ['universityEmail'],
        message:
          'Enter your university/working email before choosing it as your notification address.',
      });
    }
  });

export const resetPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Enter your registered email address.')
    .max(120, 'Email must be 120 characters or fewer.'),
});

export const loginCredentialsSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Enter a valid campus email address.')
    .max(120, 'Email must be 120 characters or fewer.'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
});

export const registerStudentPayloadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Enter your full name (at least 2 characters).')
    .max(80, 'Full name must be 80 characters or fewer.'),
  email: z
    .string()
    .trim()
    .email('Enter a valid campus email address.')
    .max(120, 'Email must be 120 characters or fewer.'),
  studentId: z
    .string()
    .trim()
    .max(32, 'Student ID must be 32 characters or fewer.')
    .optional(),
  department: z
    .string()
    .trim()
    .max(80, 'Department must be 80 characters or fewer.')
    .optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
});

export const registerStudentSchema = registerStudentPayloadSchema
  .extend({
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export const sessionSyncPayloadSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  studentId: z.string().trim().max(32).optional(),
  department: z.string().trim().max(80).optional(),
});

export const provisionStaffSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Staff name must be at least 2 characters.')
    .max(80, 'Staff name must be 80 characters or fewer.'),
  email: z
    .string()
    .trim()
    .email('Enter a valid staff email address.')
    .max(120, 'Email must be 120 characters or fewer.'),
  department: z
    .string()
    .trim()
    .min(2, 'Department is required.')
    .max(80, 'Department must be 80 characters or fewer.'),
  specialty: z
    .array(complaintCategorySchema)
    .min(1, 'Select at least one specialty category.')
    .max(6),
});

export const adminUpdateUserSchema = z
  .object({
    role: z.enum(['student', 'staff', 'admin']).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => value.role !== undefined || value.isActive !== undefined, {
    message: 'Provide a role or isActive value to update.',
  });

export const adminCleanupSchema = z.object({
  scope: z.enum(ADMIN_CLEANUP_SCOPES),
});

export type AdminUpdateUserInput = z.infer<typeof adminUpdateUserSchema>;
export type AdminCleanupInput = z.infer<typeof adminCleanupSchema>;
export type UpdateProfileInput = z.input<typeof updateProfileSchema>;
export type LoginCredentialsInput = z.input<typeof loginCredentialsSchema>;
export type RegisterStudentInput = z.input<typeof registerStudentPayloadSchema>;
export type ProvisionStaffInput = z.input<typeof provisionStaffSchema>;

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
export type UpdateProfileFormValues = z.infer<typeof updateProfileSchema>;
export type LoginCredentialsFormValues = z.infer<typeof loginCredentialsSchema>;
export type RegisterStudentFormValues = z.infer<typeof registerStudentSchema>;
export type ProvisionStaffFormValues = z.infer<typeof provisionStaffSchema>;
