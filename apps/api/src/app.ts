import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { ZodError } from 'zod';
import {
  createBookingSchema,
  createContentSchema,
  createLeadSchema,
  createVisitSchema,
  idSchema,
  saveComplianceChecksSchema,
  updateContentSchema,
} from '@cpat/shared';
import { executeProcedure, sql } from './db';

export const app = express();
app.use(helmet());
app.use(
  cors({
    origin: (process.env.CORS_ORIGIN ?? 'http://localhost:3000,http://localhost:8081').split(','),
  }),
);
app.use(express.json({ limit: '32kb' }));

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

app.get('/health', (_req, res) => res.json({ status: 'ok', demoDataOnly: true }));

app.get(
  '/content',
  asyncRoute(async (_req, res) => {
    const result = await executeProcedure('dbo.sp_ListContent');
    res.json(result.recordset);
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
  '/analytics/funnel',
  asyncRoute(async (_req, res) => {
    const result = await executeProcedure('dbo.sp_GetContentFunnel');
    res.json(result.recordset);
  }),
);

app.get(
  '/audit',
  asyncRoute(async (_req, res) => {
    const result = await executeProcedure('dbo.sp_GetAuditLog', (request) => {
      request.input('limit', sql.Int, 500);
    });
    res.json(result.recordset);
  }),
);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  void _next;
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Invalid input',
      details: err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  const errorNumber =
    typeof err === 'object' && err !== null && 'number' in err && typeof err.number === 'number'
      ? err.number
      : undefined;

  if (errorNumber !== undefined && errorNumber >= 51000 && errorNumber < 52000) {
    const status = errorNumber === 51002 ? 404 : 400;
    const message = err instanceof Error ? err.message : 'Database rule rejected this request.';
    return res.status(status).json({ error: message });
  }
  if (errorNumber === 2627 || errorNumber === 2601)
    return res.status(409).json({ error: 'This record already exists.' });
  if (errorNumber === 547)
    return res
      .status(400)
      .json({ error: 'Referenced record does not exist or violates a database rule.' });

  console.error('Unhandled API error', err);
  return res.status(500).json({ error: 'Something went wrong. Please try again.' });
});
