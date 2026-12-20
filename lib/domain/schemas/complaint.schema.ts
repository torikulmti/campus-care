import { z } from 'zod';
import {
  ATTACHMENT_MIME_TYPES,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
} from '../constants';

export const MAX_ATTACHMENTS_PER_COMPLAINT = 3;
export const MAX_ATTACHMENT_DATA_URL_CHARS = 90_000;

export const complaintCategorySchema = z.enum(COMPLAINT_CATEGORIES);

export const complaintPrioritySchema = z.enum(COMPLAINT_PRIORITIES);

export const complaintStatusSchema = z.enum(COMPLAINT_STATUSES);

export const complaintAttachmentSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(120),
  mimeType: z.enum(ATTACHMENT_MIME_TYPES),
  sizeKb: z.number().int().min(1).max(512),
  width: z.number().int().min(1).max(4096).optional(),
  height: z.number().int().min(1).max(4096).optional(),
  dataUrl: z
    .string()
    .max(MAX_ATTACHMENT_DATA_URL_CHARS, 'Compressed image exceeds 90KB limit.')
    .refine(
      (val) =>
        val.startsWith('data:image/jpeg;base64,') ||
        val.startsWith('data:image/png;base64,') ||
        val.startsWith('data:image/webp;base64,'),
      'Only compressed JPEG, PNG, or WebP evidence images are allowed.'
    ),
});

export const createComplaintSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, 'Please enter a clear title (at least 5 characters).')
    .max(120, 'Title must be 120 characters or fewer.'),
  category: complaintCategorySchema,
  location: z
    .string()
    .trim()
    .min(3, 'Specify the building, floor, or room number.')
    .max(120, 'Location must be 120 characters or fewer.'),
  priority: complaintPrioritySchema,
  description: z
    .string()
    .trim()
    .min(15, 'Describe the issue in at least 15 characters so staff can act.')
    .max(1500, 'Description must be 1500 characters or fewer.'),
  attachments: z
    .array(complaintAttachmentSchema)
    .max(
      MAX_ATTACHMENTS_PER_COMPLAINT,
      `You can attach up to ${MAX_ATTACHMENTS_PER_COMPLAINT} photos per complaint.`
    )
    .optional(),
});

export const updateComplaintStatusSchema = z.object({
  complaintId: z.string().min(1),
  status: complaintStatusSchema,
  priority: complaintPrioritySchema.optional(),
  assignedStaffUid: z.string().trim().max(128).nullable().optional(),
  assignedStaffName: z.string().trim().max(120).nullable().optional(),
  isInternal: z.boolean().optional().default(false),
  comment: z
    .string()
    .trim()
    .min(4, 'Add a brief progress note for the timeline (at least 4 characters).')
    .max(500, 'Progress note must be 500 characters or fewer.'),
});

export const assignComplaintStaffSchema = z.object({
  complaintId: z.string().min(1),
  assignedStaffUid: z.string().trim().min(1, 'Select a campus staff member.'),
  assignedStaffName: z.string().trim().min(2).max(120),
  isInternal: z.boolean().optional().default(false),
  comment: z
    .string()
    .trim()
    .min(4, 'Include an assignment note (at least 4 characters).')
    .max(500, 'Note must be 500 characters or fewer.'),
});

export const verifyComplaintSchema = z
  .object({
    complaintId: z.string().min(1),
    action: z.enum(['confirm', 'reopen']),
    comment: z
      .string()
      .trim()
      .max(500, 'Feedback must be 500 characters or fewer.')
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.action === 'reopen' && (!data.comment || data.comment.length < 4)) {
      ctx.addIssue({
        code: 'custom',
        path: ['comment'],
        message: 'Explain why the issue is not resolved (at least 4 characters).',
      });
    }
  });

export type CreateComplaintInput = z.input<typeof createComplaintSchema>;
export type UpdateComplaintStatusInput = z.input<
  typeof updateComplaintStatusSchema
>;
export type AssignComplaintInput = z.input<typeof assignComplaintStaffSchema>;
export type VerifyComplaintInput = z.input<typeof verifyComplaintSchema>;

export type CreateComplaintFormValues = z.infer<typeof createComplaintSchema>;
export type UpdateComplaintStatusFormValues = z.infer<
  typeof updateComplaintStatusSchema
>;
export type AssignComplaintStaffFormValues = z.infer<
  typeof assignComplaintStaffSchema
>;
export type VerifyComplaintFormValues = z.infer<typeof verifyComplaintSchema>;
