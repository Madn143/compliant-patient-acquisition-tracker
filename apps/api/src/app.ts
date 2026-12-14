import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { z, ZodError, type ZodType } from 'zod';
import {
  analyticsDaysSchema,
  auditRowSchema,
  auditSummarySchema,
  bookingSchema,
  channelPerformanceRowSchema,
  contentListSchema,
  contentSchema,
  contentScorecardRowSchema,
  createBookingSchema,
  createContentSchema,
  createLeadSchema,
  createVisitSchema,
  dashboardKpisSchema,
  funnelRowSchema,
  idSchema,
  leadSchema,
  ruleMatrixRowSchema,
  saveComplianceChecksSchema,
  slugSchema,
  timeSeriesRowSchema,
  updateContentSchema,
} from '@cpat/shared';
import { executeProcedure, sql, type ProcedureName } from './db';

export const app = express();
app.use(helmet());
const corsOrigins = (
  process.env.CORS_ORIGIN ?? 'http://localhost:3000,http://localhost:8081'
).split(',');
if (corsOrigins.some((origin) => origin.includes('*'))) {
  throw new Error('CORS_ORIGIN must contain explicit origins; wildcard origins are not allowed.');
}
app.use(
  cors({
    origin: corsOrigins,
  }),
);
app.use(express.json({ limit: '32kb' }));
app.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  next();
});

const windows = new Map<string, { start: number; count: number }>();
app.use((req, res, next) => {
  const now = Date.now();
  const key = req.ip ?? 'unknown';
  const value = windows.get(key);
  if (!value || now - value.start > 60_000) windows.set(key, { start: now, count: 1 });
  else if (++value.count > 120)
    return res.status(429).json({ error: 'Too many requests. Try again shortly.' });
  next();
});

const asyncRoute =
  (handler: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    void handler(req, res).catch(next);
  };

const firstRecord = <T>(records: readonly T[], procedureName: string): T => {
  const record = records[0];
  if (record === undefined) throw new Error(`${procedureName} returned no result row.`);
  return record;
};

const parseResponse = <T>(schema: ZodType<T>, value: unknown, procedureName: string): T => {
  try {
    return schema.parse(value);
  } catch (error) {
    console.error(`Invalid response from ${procedureName}`, error);
    throw new Error('Invalid database response.');
  }
};

const analyticsRowsRoute = <T>(procedureName: ProcedureName, rowSchema: ZodType<T>) =>
  asyncRoute(async (req, res) => {
    const days = analyticsDaysSchema.parse(req.query.days);
    const result = await executeProcedure(procedureName, (request) => {
      request.input('days', sql.Int, days);
    });
    const rows = parseResponse(z.array(rowSchema), result.recordset, procedureName);
    res.json(rows);
  });

app.get('/health', (_req, res) => res.json({ status: 'ok', demoDataOnly: true }));

app.get(
  '/content',
  asyncRoute(async (_req, res) => {
    const result = await executeProcedure('dbo.sp_ListContent');
    res.json(parseResponse(contentListSchema, result.recordset, 'dbo.sp_ListContent'));
  }),
);

app.get(
  '/content/slug/:slug',
  asyncRoute(async (req, res) => {
    const slug = slugSchema.parse(req.params.slug);
    const result = await executeProcedure('dbo.sp_GetContentBySlug', (request) => {
      request.input('slug', sql.NVarChar(200), slug);
    });
    const content = parseResponse(
      contentSchema,
      firstRecord(result.recordset, 'dbo.sp_GetContentBySlug'),
      'dbo.sp_GetContentBySlug',
    );
    if (content.status !== 'Published') {
      return res.status(404).json({ error: 'Content not found.' });
    }
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json(content);
  }),
);

app.get(
  '/content/slugs',
  asyncRoute(async (_req, res) => {
    const result = await executeProcedure('dbo.sp_ListPublishedSlugs');
    const rows = parseResponse(
      z.array(z.object({ slug: slugSchema })),
      result.recordset,
      'dbo.sp_ListPublishedSlugs',
    );
    const slugs = rows.map(({ slug }) => slug);
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json(slugs);
  }),
);

app.post(
  '/content',
  asyncRoute(async (req, res) => {
    const body = createContentSchema.parse(req.body);
    const result = await executeProcedure('dbo.sp_CreateContent', (request) => {
      request.input('title', sql.NVarChar(200), body.title);
      request.input('type', sql.NVarChar(20), body.type);
      request.input('author_doctor', sql.NVarChar(160), body.author_doctor);
      request.input('cost_spent', sql.Decimal(12, 2), body.cost_spent);
      request.input('slug', sql.NVarChar(200), body.slug ?? null);
      request.input('summary', sql.NVarChar(500), body.summary);
      request.input('body', sql.NVarChar(sql.MAX), body.body);
      request.input('category', sql.NVarChar(80), body.category);
      request.input('tags', sql.NVarChar(500), body.tags);
      request.input('reading_minutes', sql.SmallInt, body.reading_minutes);
      request.input('reviewed_by', sql.NVarChar(160), body.reviewed_by);
      request.input(
        'last_reviewed',
        sql.Date,
        body.last_reviewed === null
          ? null
          : new Date(`${body.last_reviewed}T00:00:00.000Z`),
      );
    });
    res.status(201).json(firstRecord(result.recordset, 'dbo.sp_CreateContent'));
  }),
);

app.put(
  '/content/:id',
  asyncRoute(async (req, res) => {
    const contentId = idSchema.parse(req.params.id);
    const body = updateContentSchema.parse(req.body);
    await executeProcedure('dbo.sp_UpdateContent', (request) => {
      request.input('id', sql.Int, contentId);
      request.input('title', sql.NVarChar(200), body.title);
      request.input('type', sql.NVarChar(20), body.type);
      request.input('author_doctor', sql.NVarChar(160), body.author_doctor);
      request.input('cost_spent', sql.Decimal(12, 2), body.cost_spent);
      request.input('slug', sql.NVarChar(200), body.slug ?? null);
      request.input('summary', sql.NVarChar(500), body.summary ?? null);
      request.input('body', sql.NVarChar(sql.MAX), body.body ?? null);
      request.input('category', sql.NVarChar(80), body.category ?? null);
      request.input('tags', sql.NVarChar(500), body.tags ?? null);
      request.input('reading_minutes', sql.SmallInt, body.reading_minutes ?? null);
      request.input('reviewed_by', sql.NVarChar(160), body.reviewed_by ?? null);
      request.input(
        'last_reviewed',
        sql.Date,
        body.last_reviewed == null
          ? null
          : new Date(`${body.last_reviewed}T00:00:00.000Z`),
      );
      request.input('last_reviewed_supplied', sql.Bit, body.last_reviewed !== undefined);
    });
    res.json({ updated: true });
  }),
);

app.post(
  '/content/:id/publish',
  asyncRoute(async (req, res) => {
    await executeProcedure('dbo.sp_PublishContent', (request) => {
      request.input('content_id', sql.Int, idSchema.parse(req.params.id));
    });
    res.json({ published: true });
  }),
);

app.get(
  '/content/:id/compliance',
  asyncRoute(async (req, res) => {
    const result = await executeProcedure('dbo.sp_GetContentCompliance', (request) => {
      request.input('content_id', sql.Int, idSchema.parse(req.params.id));
    });
    res.json(result.recordset);
  }),
);

app.put(
  '/content/:id/compliance',
  asyncRoute(async (req, res) => {
    const contentId = idSchema.parse(req.params.id);
    const checks = saveComplianceChecksSchema.parse(req.body);

    for (const check of checks) {
      await executeProcedure('dbo.sp_SaveComplianceCheck', (request) => {
        request.input('content_id', sql.Int, contentId);
        request.input('rule', sql.NVarChar(200), check.rule);
        request.input('passed', sql.Bit, check.passed);
      });
    }

    res.json({ saved: checks.length });
  }),
);

app.post(
  '/visits',
  asyncRoute(async (req, res) => {
    const body = createVisitSchema.parse(req.body);
    const result = await executeProcedure('dbo.sp_LogVisit', (request) => {
      request.input('content_id', sql.Int, body.content_id);
      request.input('source', sql.NVarChar(80), body.source);
    });
    res.status(201).json(firstRecord(result.recordset, 'dbo.sp_LogVisit'));
  }),
);

app.post(
  '/leads',
  asyncRoute(async (req, res) => {
    const body = createLeadSchema.parse(req.body);
    const result = await executeProcedure('dbo.sp_CaptureLead', (request) => {
      request.input('content_id', sql.Int, body.content_id);
      request.input('name', sql.NVarChar(120), body.name);
      request.input('email', sql.NVarChar(254), body.email);
      request.input('consent_given', sql.Bit, body.consent_given);
    });
    res.status(201).json(firstRecord(result.recordset, 'dbo.sp_CaptureLead'));
  }),
);

app.get(
  '/leads',
  asyncRoute(async (_req, res) => {
    const result = await executeProcedure('dbo.sp_ListLeads');
    res.json(parseResponse(z.array(leadSchema), result.recordset, 'dbo.sp_ListLeads'));
  }),
);

app.post(
  '/bookings',
  asyncRoute(async (req, res) => {
    const body = createBookingSchema.parse(req.body);
    const result = await executeProcedure('dbo.sp_RecordBooking', (request) => {
      request.input('lead_id', sql.Int, body.lead_id);
    });
    res.status(201).json(firstRecord(result.recordset, 'dbo.sp_RecordBooking'));
  }),
);

app.get(
  '/bookings',
  asyncRoute(async (_req, res) => {
    const result = await executeProcedure('dbo.sp_ListBookings');
    res.json(parseResponse(z.array(bookingSchema), result.recordset, 'dbo.sp_ListBookings'));
  }),
);

app.get(
  '/analytics/funnel',
  asyncRoute(async (_req, res) => {
    const result = await executeProcedure('dbo.sp_GetContentFunnel');
    res.json(parseResponse(z.array(funnelRowSchema), result.recordset, 'dbo.sp_GetContentFunnel'));
  }),
);

app.get(
  '/analytics/kpis',
  asyncRoute(async (req, res) => {
    const days = analyticsDaysSchema.parse(req.query.days);
    const result = await executeProcedure('dbo.sp_GetDashboardKpis', (request) => {
      request.input('days', sql.Int, days);
    });
    res.json(
      parseResponse(
        dashboardKpisSchema,
        firstRecord(result.recordset, 'dbo.sp_GetDashboardKpis'),
        'dbo.sp_GetDashboardKpis',
      ),
    );
  }),
);

app.get('/analytics/timeseries', analyticsRowsRoute('dbo.sp_GetTimeSeries', timeSeriesRowSchema));
app.get(
  '/analytics/channels',
  analyticsRowsRoute('dbo.sp_GetChannelPerformance', channelPerformanceRowSchema),
);
app.get(
  '/analytics/scorecard',
  analyticsRowsRoute('dbo.sp_GetContentScorecard', contentScorecardRowSchema),
);
app.get(
  '/analytics/rule-matrix',
  analyticsRowsRoute('dbo.sp_GetRuleMatrix', ruleMatrixRowSchema),
);
app.get(
  '/analytics/audit-summary',
  asyncRoute(async (req, res) => {
    const days = analyticsDaysSchema.parse(req.query.days);
    const result = await executeProcedure('dbo.sp_GetAuditSummary', (request) => {
      request.input('days', sql.Int, days);
    });
    res.json(
      parseResponse(
        auditSummarySchema,
        {
          by_day: result.recordsets[0] ?? [],
          latest: result.recordsets[1] ?? [],
        },
        'dbo.sp_GetAuditSummary',
      ),
    );
  }),
);

app.get(
  '/audit',
  asyncRoute(async (_req, res) => {
    const result = await executeProcedure('dbo.sp_GetAuditLog', (request) => {
      request.input('limit', sql.Int, 500);
    });
    res.json(parseResponse(z.array(auditRowSchema), result.recordset, 'dbo.sp_GetAuditLog'));
  }),
);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  void _next;
  if (err instanceof ZodError) {
    console.warn('Invalid API request', err.issues);
    return res.status(400).json({ error: 'Invalid input' });
  }

  const errorNumber =
    typeof err === 'object' && err !== null && 'number' in err && typeof err.number === 'number'
      ? err.number
      : undefined;

  if (errorNumber !== undefined && errorNumber >= 51000 && errorNumber < 52000) {
    console.error('Database rule rejected API request', err);
    const status = errorNumber === 51002 || errorNumber === 51012 ? 404 : 400;
    return res.status(status).json({ error: 'Request could not be completed.' });
  }
  if (errorNumber === 2627 || errorNumber === 2601) {
    console.error('Database uniqueness rule rejected API request', err);
    return res.status(409).json({ error: 'Request could not be completed.' });
  }
  if (errorNumber === 547)
    console.error('Database reference rule rejected API request', err);
  if (errorNumber === 547)
    return res.status(400).json({ error: 'Request could not be completed.' });

  console.error('Unhandled API error', err);
  return res.status(500).json({ error: 'Something went wrong. Please try again.' });
});
