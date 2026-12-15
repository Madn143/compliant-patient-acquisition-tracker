import { z } from 'zod';

export const CONTENT_TYPES = ['Article', 'Webinar', 'Post'] as const;
export const CONTENT_STATUSES = ['Draft', 'Published'] as const;

export type ContentType = (typeof CONTENT_TYPES)[number];
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const slugSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export type Slug = z.infer<typeof slugSchema>;

export const analyticsDaysSchema = z
  .enum(['7', '30', '90'])
  .default('90')
  .transform((value) => (value === '7' ? 7 : value === '30' ? 30 : 90));
export type AnalyticsDays = z.infer<typeof analyticsDaysSchema>;

const dateOnlySchema = z
  .union([z.date(), z.string().min(10)])
  .transform((value) => (value instanceof Date ? value.toISOString().slice(0, 10) : value.slice(0, 10)));

const dateTimeSchema = z
  .union([z.date(), z.string().min(1)])
  .transform((value) => (value instanceof Date ? value.toISOString() : value));

const countSchema = z
  .union([z.number(), z.string().regex(/^\d+$/)])
  .transform((value) => (typeof value === 'string' ? Number(value) : value))
  .pipe(z.number().int().nonnegative().safe());

export const idSchema = z.coerce.number().int().positive().max(2_147_483_647);
export type Id = z.infer<typeof idSchema>;
export const idResultSchema = z.object({ id: idSchema });
export type IdResult = z.infer<typeof idResultSchema>;

export const contentSchema = z.object({
  id: idSchema,
  title: z.string().trim().min(1).max(200),
  type: z.enum(CONTENT_TYPES),
  author_doctor: z.string().trim().min(1).max(160),
  slug: slugSchema,
  summary: z.string().max(500),
  body: z.string(),
  category: z.string().min(1).max(80),
  tags: z.string().max(500),
  reading_minutes: z.number().int().positive(),
  reviewed_by: z.string().min(1).max(160),
  last_reviewed: dateOnlySchema.nullable(),
  disclaimer_included: z.boolean(),
  status: z.enum(CONTENT_STATUSES),
  publish_date: dateOnlySchema.nullable(),
  cost_spent: z.number().finite().min(0).max(9_999_999_999.99),
});
export type Content = z.infer<typeof contentSchema>;
export const contentListSchema = z.array(contentSchema);

const contentDateInputSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Enter a valid calendar date.');

export const createContentSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    type: z.enum(CONTENT_TYPES),
    author_doctor: z.string().trim().min(1).max(160),
    cost_spent: z.number().finite().min(0).max(9_999_999_999.99).default(0),
    slug: slugSchema.optional(),
    summary: z.string().max(500).default(''),
    body: z.string().default(''),
    category: z.string().trim().min(1).max(80).default('General Health'),
    tags: z.string().max(500).default(''),
    reading_minutes: z.number().int().positive().default(1),
    reviewed_by: z.string().trim().min(1).max(160).default('Dr. A. Demo'),
    last_reviewed: contentDateInputSchema.nullable().default(null),
  })
  .strict();
export type CreateContentInput = z.input<typeof createContentSchema>;
export type CreateContentValues = z.output<typeof createContentSchema>;
export type CreateContentFormValues = CreateContentInput;

export const updateContentSchema = createContentSchema.extend({
  slug: slugSchema.optional(),
  summary: z.string().max(500).optional(),
  body: z.string().optional(),
  category: z.string().trim().min(1).max(80).optional(),
  tags: z.string().max(500).optional(),
  reading_minutes: z.number().int().positive().optional(),
  reviewed_by: z.string().trim().min(1).max(160).optional(),
  last_reviewed: contentDateInputSchema.nullable().optional(),
});
export type UpdateContentInput = z.input<typeof updateContentSchema>;
export type UpdateContentValues = z.output<typeof updateContentSchema>;
export type UpdateContentFormValues = UpdateContentInput;

export const leadSchema = z.object({
  id: idSchema,
  content_id: idSchema,
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  consent_given: z.boolean(),
  consent_date: dateTimeSchema.optional(),
  created_at: dateTimeSchema.optional(),
});
export type Lead = z.infer<typeof leadSchema>;

export const createLeadSchema = z
  .object({
    content_id: idSchema,
    name: z.string().trim().min(1).max(120),
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .refine((value) => value.toLowerCase().endsWith('@example.com'), {
        message: 'Use a fictional @example.com address.',
      }),
    consent_given: z.boolean(),
  })
  .strict();
export type CreateLeadInput = z.infer<typeof createLeadSchema>;

export const bookingSchema = z.object({
  id: idSchema,
  lead_id: idSchema,
  booking_date: dateTimeSchema,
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

export const publishReadinessRowSchema = z.object({
  rule: z.string().trim().min(1).max(200),
  status: z.enum(['Missing', 'Failed']),
});
export const publishReadinessSchema = z.array(publishReadinessRowSchema);
export type PublishReadinessRow = z.infer<typeof publishReadinessRowSchema>;
export type PublishReadiness = z.infer<typeof publishReadinessSchema>;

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
  visits: countSchema,
  signups: countSchema,
  bookings: countSchema,
  cost_per_booking: z.number().finite().nullable(),
});
export type FunnelRow = z.infer<typeof funnelRowSchema>;

export const dashboardKpisSchema = z.object({
  visits: countSchema,
  leads: countSchema,
  bookings: countSchema,
  published_items: countSchema,
  average_compliance_score: z.number().finite().nullable(),
  published_items_with_failing_checks: countSchema,
});
export type DashboardKpis = z.infer<typeof dashboardKpisSchema>;

export const timeSeriesRowSchema = z.object({
  activity_date: dateOnlySchema,
  visits: countSchema,
  leads: countSchema,
  bookings: countSchema,
});
export type TimeSeriesRow = z.infer<typeof timeSeriesRowSchema>;

export const channelPerformanceRowSchema = z.object({
  type: z.enum(CONTENT_TYPES),
  visits: countSchema,
  leads: countSchema,
  bookings: countSchema,
  lead_rate_percent: z.number().finite().nullable(),
  booking_rate_percent: z.number().finite().nullable(),
});
export type ChannelPerformanceRow = z.infer<typeof channelPerformanceRowSchema>;

export const contentScorecardRowSchema = z.object({
  content_id: idSchema,
  title: z.string(),
  type: z.enum(CONTENT_TYPES),
  status: z.enum(CONTENT_STATUSES),
  slug: slugSchema,
  visits: countSchema,
  leads: countSchema,
  bookings: countSchema,
  compliance_checks: countSchema,
  failed_checks: countSchema,
  compliance_score: z.number().finite().nullable(),
});
export type ContentScorecardRow = z.infer<typeof contentScorecardRowSchema>;

export const ruleMatrixRowSchema = z.object({
  content_id: idSchema,
  title: z.string(),
  rule: z.string(),
  passed: z.boolean().nullable(),
  pass_rate_percent: z.number().finite().nullable(),
});
export type RuleMatrixRow = z.infer<typeof ruleMatrixRowSchema>;

export const auditSummaryByDaySchema = z.object({
  audit_date: dateOnlySchema,
  action: z.string(),
  event_count: countSchema,
});
export type AuditSummaryByDay = z.infer<typeof auditSummaryByDaySchema>;

export const auditRowSchema = z.object({
  id: countSchema.pipe(z.number().positive()),
  table_name: z.string(),
  action: z.string(),
  record_id: z.string(),
  changed_at: dateTimeSchema,
  details: z.string().nullable(),
});
export type AuditRow = z.infer<typeof auditRowSchema>;

export const auditSummarySchema = z.object({
  by_day: z.array(auditSummaryByDaySchema),
  latest: z.array(auditRowSchema).max(20),
});
export type AuditSummary = z.infer<typeof auditSummarySchema>;

export const publishedSlugsSchema = z.array(slugSchema);
export type PublishedSlugs = z.infer<typeof publishedSlugsSchema>;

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
