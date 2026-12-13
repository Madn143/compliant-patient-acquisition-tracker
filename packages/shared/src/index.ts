import { z } from 'zod';

export const CONTENT_TYPES = ['Article', 'Webinar', 'Post'] as const;
export const CONTENT_STATUSES = ['Draft', 'Published'] as const;

export type ContentType = (typeof CONTENT_TYPES)[number];
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const idSchema = z.coerce.number().int().positive().max(2_147_483_647);
export type Id = z.infer<typeof idSchema>;

export const contentSchema = z.object({
  id: idSchema,
  title: z.string().trim().min(1).max(200),
  type: z.enum(CONTENT_TYPES),
  author_doctor: z.string().trim().min(1).max(160),
  status: z.enum(CONTENT_STATUSES),
  publish_date: z.string().nullable().optional(),
  cost_spent: z.number().finite().min(0).max(9_999_999_999.99),
});
export type Content = z.infer<typeof contentSchema>;

export const createContentSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    type: z.enum(CONTENT_TYPES),
    author_doctor: z.string().trim().min(1).max(160),
    cost_spent: z.number().finite().min(0).max(9_999_999_999.99).default(0),
  })
  .strict();
export type CreateContentInput = z.infer<typeof createContentSchema>;

export const updateContentSchema = createContentSchema;
export type UpdateContentInput = z.infer<typeof updateContentSchema>;

export const leadSchema = z.object({
  id: idSchema,
  content_id: idSchema,
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  consent_given: z.boolean(),
  consent_date: z.string().optional(),
  created_at: z.string().optional(),
});
export type Lead = z.infer<typeof leadSchema>;

export const createLeadSchema = z
  .object({
    content_id: idSchema,
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().email().max(254),
    consent_given: z.boolean(),
  })
  .strict();
export type CreateLeadInput = z.infer<typeof createLeadSchema>;

export const bookingSchema = z.object({
  id: idSchema,
  lead_id: idSchema,
  booking_date: z.string(),
});
export type Booking = z.infer<typeof bookingSchema>;

export const createBookingSchema = z.object({ lead_id: idSchema }).strict();
export type CreateBookingInput = z.infer<typeof createBookingSchema>;

export const complianceCheckSchema = z.object({
  id: idSchema,
  content_id: idSchema,
  rule: z.string().trim().min(1).max(200),
  passed: z.boolean(),
  checked_at: z.string(),
});
export type ComplianceCheck = z.infer<typeof complianceCheckSchema>;

export const saveComplianceChecksSchema = z
  .array(
    z
      .object({
        rule: z.string().trim().min(1).max(200),
        passed: z.boolean(),
      })
      .strict(),
  )
  .min(1);
export type SaveComplianceChecksInput = z.infer<typeof saveComplianceChecksSchema>;

export const funnelRowSchema = z.object({
  content_id: idSchema,
  title: z.string(),
  type: z.enum(CONTENT_TYPES),
  status: z.enum(CONTENT_STATUSES),
  cost_spent: z.number().finite(),
  visits: z.number().int().nonnegative(),
  signups: z.number().int().nonnegative(),
  bookings: z.number().int().nonnegative(),
  cost_per_booking: z.number().finite().nullable(),
});
export type FunnelRow = z.infer<typeof funnelRowSchema>;

export const auditRowSchema = z.object({
  id: z.number().int().positive(),
  table_name: z.string(),
  action: z.string(),
  record_id: z.string(),
  changed_at: z.string(),
  details: z.string().nullable(),
});
export type AuditRow = z.infer<typeof auditRowSchema>;

export const visitSchema = z.object({
  id: z.number().int().positive(),
  content_id: idSchema,
  source: z.string().trim().min(1).max(80),
  visit_date: z.string().optional(),
});
export type Visit = z.infer<typeof visitSchema>;

export const createVisitSchema = z
  .object({
    content_id: idSchema,
    source: z.string().trim().min(1).max(80),
  })
  .strict();
export type CreateVisitInput = z.infer<typeof createVisitSchema>;
