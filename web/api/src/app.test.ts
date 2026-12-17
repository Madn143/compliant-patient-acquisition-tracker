import request from 'supertest';
import { z } from 'zod';
import {
  auditSummarySchema,
  auditRowSchema,
  bookingSchema,
  channelPerformanceRowSchema,
  contentListSchema,
  contentSchema,
  contentScorecardRowSchema,
  dashboardKpisSchema,
  funnelRowSchema,
  leadSchema,
  publishedSlugsSchema,
  ruleMatrixRowSchema,
  timeSeriesRowSchema,
} from '@cpat/shared';
import { app } from './app';
import { executeProcedure, sql } from './db';
import { assertProductionEnvironment, issueAccessToken } from './auth';

jest.mock('./db', () => ({
  ...jest.requireActual('./db'),
  executeProcedure: jest.fn(),
}));

const mockedExecuteProcedure = jest.mocked(executeProcedure);
const authorization = (role: 'admin' | 'viewer') => ({
  Authorization: `Bearer ${issueAccessToken(role)}`,
});
const demoContentRow = {
  id: 1,
  title: 'Demo article',
  type: 'Article',
  author_doctor: 'Dr. A. Demo',
  slug: 'demo-article',
  summary: 'A demo summary',
  body: 'Demo body',
  category: 'General Health',
  tags: 'demo,health',
  reading_minutes: 3,
  reviewed_by: 'Dr. A. Demo',
  last_reviewed: new Date('2026-12-01T00:00:00.000Z'),
  disclaimer_included: true,
  status: 'Published',
  publish_date: new Date('2026-12-05T00:00:00.000Z'),
  cost_spent: 5,
};

describe('database-enforced consent and publication rules', () => {
  beforeEach(() => {
    mockedExecuteProcedure.mockReset();
    process.env.ADMIN_USERNAME = 'test-admin';
    process.env.ADMIN_PASSWORD = 'test-password';
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('health check does not query SQL Server', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', demoDataOnly: true });
    expect(mockedExecuteProcedure).not.toHaveBeenCalled();
  });

  test('production configuration rejects missing and example secrets or credentials', () => {
    const valid = {
      NODE_ENV: 'production',
      JWT_SECRET: 's'.repeat(32),
      ADMIN_USERNAME: 'unique-admin-user',
      ADMIN_PASSWORD: 'unique-admin-passphrase',
    };
    expect(() => assertProductionEnvironment(valid)).not.toThrow();
    expect(() => assertProductionEnvironment({ ...valid, JWT_SECRET: 'short' })).toThrow(
      'JWT_SECRET',
    );
    expect(() =>
      assertProductionEnvironment({ ...valid, ADMIN_USERNAME: 'CHANGE_ME_admin_username' }),
    ).toThrow('ADMIN_USERNAME');
    expect(() =>
      assertProductionEnvironment({ ...valid, ADMIN_PASSWORD: 'password' }),
    ).toThrow('ADMIN_PASSWORD');
  });

  test('viewer tokens can read admin data and expire after their lifetime', async () => {
    mockedExecuteProcedure.mockResolvedValue({ recordset: [] } as never);

    const response = await request(app)
      .get('/analytics/scorecard')
      .set(authorization('viewer'));
    expect(response.status).toBe(200);
    expect(mockedExecuteProcedure).toHaveBeenCalledWith(
      'dbo.sp_GetContentScorecard',
      expect.any(Function),
    );

    const expired = await request(app)
      .get('/analytics/scorecard')
      .set('Authorization', `Bearer ${issueAccessToken('viewer', -1)}`);
    expect(expired.status).toBe(401);
    expect(expired.body).toEqual({ error: 'Invalid or expired token' });
  });

  test('viewer tokens are rejected on every administrative write', async () => {
    const cases = [
      request(app).post('/content').send({}),
      request(app).put('/content/1').send({}),
      request(app).post('/content/1/publish'),
      request(app).put('/content/1/compliance').send([]),
      request(app).post('/bookings').send({ lead_id: 1 }),
      request(app).post('/leads').send({
        content_id: 1,
        name: 'Fictional Example',
        email: 'fictional@example.com',
        consent_given: true,
      }),
      request(app).post('/visits').send({ content_id: 1, source: 'demo' }),
    ];

    for (const pending of cases) {
      const response = await pending.set(authorization('viewer'));
      expect(response.status).toBe(403);
      expect(response.body).toEqual({ error: 'Read-only demo' });
    }
    expect(mockedExecuteProcedure).not.toHaveBeenCalled();
  });

  test('admin login grants write access and demo login issues a viewer token', async () => {
    const demo = await request(app).post('/auth/demo').send({});
    expect(demo.status).toBe(200);
    expect(demo.body).toMatchObject({ role: 'viewer', expires_in: 1800 });

    mockedExecuteProcedure.mockResolvedValue({ recordset: [{ id: 8 }] } as never);
    const login = await request(app).post('/auth/login').send({
      username: 'test-admin',
      password: 'test-password',
    });
    expect(login.status).toBe(200);
    expect(login.body).toMatchObject({ role: 'admin' });
    const response = await request(app)
      .post('/content')
      .set('Authorization', `Bearer ${login.body.access_token}`)
      .send({
        title: 'Demo title',
        type: 'Article',
        author_doctor: 'Dr. A. Demo',
      });
    expect(response.status).toBe(201);
  });

  test('publish readiness uses only its read-only stored procedure', async () => {
    mockedExecuteProcedure.mockResolvedValue({
      recordset: [{ rule: 'Doctor-reviewed', status: 'Failed' }],
    } as never);

    const response = await request(app)
      .get('/content/9/publish-readiness')
      .set(authorization('viewer'));

    expect(response.status).toBe(200);
    expect(response.body).toEqual([{ rule: 'Doctor-reviewed', status: 'Failed' }]);
    expect(mockedExecuteProcedure).toHaveBeenCalledTimes(1);
    expect(mockedExecuteProcedure).toHaveBeenCalledWith(
      'dbo.sp_CheckPublishReadiness',
      expect.any(Function),
    );
  });

  test('rejects lead capture when SQL Server reports missing consent', async () => {
    mockedExecuteProcedure.mockRejectedValue(
      Object.assign(new Error('Consent is required to capture a lead.'), { number: 51001 }),
    );

    const response = await request(app).post('/leads').send({
      content_id: 1,
      name: 'Demo User',
      email: 'no-consent@example.com',
      consent_given: false,
    });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'Request could not be completed.' });
    expect(mockedExecuteProcedure).toHaveBeenCalledWith('dbo.sp_CaptureLead', expect.any(Function));
  });

  test('returns generic errors while logging database details server-side', async () => {
    mockedExecuteProcedure.mockRejectedValue(new Error('private database connection detail'));

    const response = await request(app).get('/content').set(authorization('viewer'));

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'Something went wrong. Please try again.' });
    expect(console.error).toHaveBeenCalledWith(
      'Unhandled API error',
      expect.objectContaining({ message: 'private database connection detail' }),
    );
  });

  test('maps exhausted transient database connection failures to 503', async () => {
    mockedExecuteProcedure.mockRejectedValueOnce(
      Object.assign(new Error('Database is not currently available'), { number: 40613 }),
    );
    const response = await request(app).get('/content/slugs');
    expect(response.status).toBe(503);
    expect(response.headers['retry-after']).toBe('15');
    expect(response.body).toEqual({ error: 'database_waking' });
  });

  test('demo and admin login use separate rate-limit windows', async () => {
    let isolatedApp: typeof app | undefined;
    jest.isolateModules(() => {
      isolatedApp = jest.requireActual<typeof import('./app')>('./app').app;
    });
    if (!isolatedApp) throw new Error('Isolated API app did not load.');
    for (let index = 0; index < 10; index += 1) {
      expect((await request(isolatedApp).post('/auth/demo')).status).toBe(200);
    }
    for (let index = 0; index < 10; index += 1) {
      expect((await request(isolatedApp).post('/auth/login').send({
        username: 'test-admin', password: 'test-password',
      })).status).toBe(200);
    }
    expect((await request(isolatedApp).post('/auth/demo')).status).toBe(429);
  });

  test('public submission limits use SQL totals and return a retryable limit response', async () => {
    mockedExecuteProcedure.mockRejectedValue(
      Object.assign(new Error('The daily demo submission limit has been reached.'), {
        number: 51020,
      }),
    );

    const response = await request(app)
      .post('/visits')
      .send({ content_id: 1, source: 'demo' });

    expect(response.status).toBe(429);
    expect(response.body.error).toContain('daily demo submission limit');
    const bind = mockedExecuteProcedure.mock.calls[0]?.[1];
    const input = jest.fn();
    bind?.({ input } as unknown as sql.Request);
    expect(input).toHaveBeenCalledWith('is_public', sql.Bit, true);
  });

  test('submission payloads are capped and lead emails must be fictional', async () => {
    const oversized = await request(app)
      .post('/visits')
      .send({ content_id: 1, source: 'x'.repeat(5000) });
    expect(oversized.status).toBe(413);

    const realDomain = await request(app).post('/leads').send({
      content_id: 1,
      name: 'Fictional Example',
      email: 'person@gmail.com',
      consent_given: true,
    });
    expect(realDomain.status).toBe(400);
    expect(mockedExecuteProcedure).not.toHaveBeenCalled();
  });

  test('admin lead submissions are marked private and remain available', async () => {
    mockedExecuteProcedure.mockResolvedValue({ recordset: [{ id: 11 }] } as never);

    const response = await request(app)
      .post('/leads')
      .set(authorization('admin'))
      .send({
        content_id: 1,
        name: 'Fictional Example',
        email: 'fictional@example.com',
        consent_given: true,
      });

    expect(response.status).toBe(201);
    const bind = mockedExecuteProcedure.mock.calls[0]?.[1];
    const input = jest.fn();
    bind?.({ input } as unknown as sql.Request);
    expect(input).toHaveBeenCalledWith('is_public', sql.Bit, false);
  });

  test('blocks publication when SQL Server reports a failed compliance check', async () => {
    mockedExecuteProcedure.mockRejectedValue(
      Object.assign(new Error('Publication blocked: one or more compliance checks failed.'), {
        number: 51004,
      }),
    );

    const response = await request(app).post('/content/9/publish').set(authorization('admin'));

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'Request could not be completed.' });
    expect(mockedExecuteProcedure).toHaveBeenCalledWith(
      'dbo.sp_PublishContent',
      expect.any(Function),
    );
  });

  test('passes all extended content fields to the create procedure', async () => {
    mockedExecuteProcedure.mockResolvedValue({ recordset: [{ id: 8 }] } as never);

    const response = await request(app).post('/content').set(authorization('admin')).send({
      title: 'Demo title',
      type: 'Article',
      author_doctor: 'Dr. A. Demo',
      cost_spent: 0,
      slug: 'demo-title',
      summary: 'A short demo summary',
      body: '## Demo body',
      category: 'General Health',
      tags: 'demo,health',
      reading_minutes: 4,
      reviewed_by: 'Dr. A. Demo',
      last_reviewed: '2026-12-01',
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ id: 8 });
    expect(mockedExecuteProcedure).toHaveBeenCalledWith('dbo.sp_CreateContent', expect.any(Function));
    const bind = mockedExecuteProcedure.mock.calls[0]?.[1];
    const input = jest.fn();
    bind?.({ input } as unknown as sql.Request);
    expect(input).toHaveBeenCalledWith('slug', sql.NVarChar(200), 'demo-title');
    expect(input).toHaveBeenCalledWith('summary', sql.NVarChar(500), 'A short demo summary');
    expect(input).toHaveBeenCalledWith('body', sql.NVarChar(sql.MAX), '## Demo body');
    expect(input).toHaveBeenCalledWith('reading_minutes', sql.SmallInt, 4);
    expect(input).toHaveBeenCalledWith('last_reviewed', sql.Date, new Date('2026-12-01T00:00:00.000Z'));
  });

  test('updates content fields and distinguishes an explicit null review date', async () => {
    mockedExecuteProcedure.mockResolvedValue({ recordset: [] } as never);

    const response = await request(app).put('/content/8').set(authorization('admin')).send({
      title: 'Updated demo title',
      type: 'Article',
      author_doctor: 'Dr. A. Demo',
      cost_spent: 0,
      slug: 'updated-demo-title',
      summary: 'Updated summary',
      body: 'Updated Markdown',
      category: 'Sleep',
      tags: 'demo,sleep',
      reading_minutes: 5,
      reviewed_by: 'Dr. B. Sample',
      last_reviewed: null,
    });

    expect(response.status).toBe(200);
    expect(mockedExecuteProcedure).toHaveBeenCalledWith('dbo.sp_UpdateContent', expect.any(Function));
    const bind = mockedExecuteProcedure.mock.calls[0]?.[1];
    const input = jest.fn();
    bind?.({ input } as unknown as sql.Request);
    expect(input).toHaveBeenCalledWith('body', sql.NVarChar(sql.MAX), 'Updated Markdown');
    expect(input).toHaveBeenCalledWith('category', sql.NVarChar(80), 'Sleep');
    expect(input).toHaveBeenCalledWith('last_reviewed', sql.Date, null);
    expect(input).toHaveBeenCalledWith('last_reviewed_supplied', sql.Bit, true);
  });

  test('lists leads and bookings using their validated shared response schemas', async () => {
    mockedExecuteProcedure
      .mockResolvedValueOnce({
        recordset: [{
          id: 3,
          content_id: 1,
          name: 'Fictional Example',
          email: 'demo@example.com',
          consent_given: true,
          consent_date: new Date('2026-12-13T10:00:00.000Z'),
          created_at: new Date('2026-12-13T10:00:00.000Z'),
        }],
      } as never)
      .mockResolvedValueOnce({
        recordset: [{ id: 5, lead_id: 3, booking_date: new Date('2026-12-14T10:00:00.000Z') }],
      } as never);

    const leads = await request(app).get('/leads').set(authorization('viewer'));
    expect(leads.status).toBe(200);
    expect(z.array(leadSchema).safeParse(leads.body).success).toBe(true);
    expect(mockedExecuteProcedure).toHaveBeenLastCalledWith('dbo.sp_ListLeads');

    const bookings = await request(app).get('/bookings').set(authorization('viewer'));
    expect(bookings.status).toBe(200);
    expect(z.array(bookingSchema).safeParse(bookings.body).success).toBe(true);
    expect(mockedExecuteProcedure).toHaveBeenLastCalledWith('dbo.sp_ListBookings');
  });

  test('validates audit records returned by the admin API', async () => {
    mockedExecuteProcedure.mockResolvedValue({
      recordset: [{
        id: 12,
        table_name: 'Content',
        action: 'UPDATE',
        record_id: '8',
        changed_at: new Date('2026-12-13T10:00:00.000Z'),
        details: 'Demo draft updated.',
      }],
    } as never);

    const response = await request(app).get('/audit').set(authorization('viewer'));
    expect(response.status).toBe(200);
    expect(z.array(auditRowSchema).safeParse(response.body).success).toBe(true);
    expect(mockedExecuteProcedure).toHaveBeenCalledWith('dbo.sp_GetAuditLog', expect.any(Function));
  });

  test('rejects wildcard CORS origins', async () => {
    const previousOrigin = process.env.CORS_ORIGIN;
    process.env.CORS_ORIGIN = '*';

    try {
      expect(() =>
        jest.isolateModules(() => {
          jest.requireActual('./app');
        }),
      ).toThrow('CORS_ORIGIN must contain explicit origins');
    } finally {
      if (previousOrigin === undefined) delete process.env.CORS_ORIGIN;
      else process.env.CORS_ORIGIN = previousOrigin;
    }
  });

  test('rejects invalid rate-limit environment values during app startup', async () => {
    const previous = process.env.RATE_LIMIT_GLOBAL_PER_MIN;
    process.env.RATE_LIMIT_GLOBAL_PER_MIN = '0';
    try {
      expect(() => jest.isolateModules(() => {
        jest.requireActual('./app');
      })).toThrow(
        'RATE_LIMIT_GLOBAL_PER_MIN must be a positive integer',
      );
    } finally {
      if (previous === undefined) delete process.env.RATE_LIMIT_GLOBAL_PER_MIN;
      else process.env.RATE_LIMIT_GLOBAL_PER_MIN = previous;
    }
  });

  test.each(['14', '7.5', '-7', '7&days=30'])(
    'rejects unsupported analytics day windows (%s)',
    async (days) => {
      const response = await request(app).get(`/analytics/kpis?days=${days}`).set(authorization('viewer'));

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: 'Invalid input' });
      expect(mockedExecuteProcedure).not.toHaveBeenCalled();
    },
  );

  test('defaults analytics queries to 90 days and returns a validated KPI shape', async () => {
    mockedExecuteProcedure.mockResolvedValue({
      recordset: [
        {
          visits: '20',
          leads: '4',
          bookings: '2',
          published_items: 11,
          average_compliance_score: 99.1,
          published_items_with_failing_checks: 0,
        },
      ],
    } as never);

    const response = await request(app).get('/analytics/kpis').set(authorization('viewer'));

    expect(response.status).toBe(200);
    expect(dashboardKpisSchema.safeParse(response.body).success).toBe(true);
    expect(response.body).toMatchObject({ visits: 20, leads: 4, bookings: 2 });
    expect(response.headers['cache-control']).toBe('private, no-store');
    expect(mockedExecuteProcedure).toHaveBeenCalledWith(
      'dbo.sp_GetDashboardKpis',
      expect.any(Function),
    );
    const bind = mockedExecuteProcedure.mock.calls[0]?.[1];
    const input = jest.fn();
    bind?.({ input } as unknown as sql.Request);
    expect(input).toHaveBeenCalledWith('days', sql.Int, 90);
  });

  test('maps analytics endpoints to their procedures and validates each row shape', async () => {
    const endpointCases = [
      {
        path: '/analytics/timeseries?days=7',
        procedure: 'dbo.sp_GetTimeSeries',
        rows: [{ activity_date: new Date('2026-12-13T00:00:00.000Z'), visits: '3', leads: '1', bookings: '0' }],
        schema: z.array(timeSeriesRowSchema),
      },
      {
        path: '/analytics/channels?days=30',
        procedure: 'dbo.sp_GetChannelPerformance',
        rows: [
          {
            type: 'Webinar',
            visits: '20',
            leads: '8',
            bookings: '4',
            lead_rate_percent: 40,
            booking_rate_percent: 50,
          },
        ],
        schema: z.array(channelPerformanceRowSchema),
      },
      {
        path: '/analytics/scorecard',
        procedure: 'dbo.sp_GetContentScorecard',
        rows: [
          {
            content_id: 1,
            title: 'Demo article',
            type: 'Article',
            status: 'Published',
            slug: 'demo-article',
            visits: '5',
            leads: '1',
            bookings: '1',
            compliance_checks: 8,
            failed_checks: 0,
            compliance_score: 100,
          },
        ],
        schema: z.array(contentScorecardRowSchema),
      },
      {
        path: '/analytics/rule-matrix?days=90',
        procedure: 'dbo.sp_GetRuleMatrix',
        rows: [
          {
            content_id: 1,
            title: 'Demo article',
            rule: 'Doctor-reviewed',
            passed: true,
            pass_rate_percent: 100,
          },
        ],
        schema: z.array(ruleMatrixRowSchema),
      },
    ] as const;

    for (const endpoint of endpointCases) {
      mockedExecuteProcedure.mockResolvedValueOnce({ recordset: endpoint.rows } as never);
      const response = await request(app).get(endpoint.path).set(authorization('viewer'));

      expect(response.status).toBe(200);
      expect(endpoint.schema.safeParse(response.body).success).toBe(true);
      if ('visits' in endpoint.rows[0]!) {
        expect(typeof response.body[0]?.visits).toBe('number');
      }
      expect(response.headers['cache-control']).toBe('private, no-store');
      expect(mockedExecuteProcedure).toHaveBeenLastCalledWith(
        endpoint.procedure,
        expect.any(Function),
      );
    }
  });

  test('returns the audit procedure result sets in a validated, non-public response', async () => {
    mockedExecuteProcedure.mockResolvedValue({
      recordsets: [
        [{ audit_date: new Date('2026-12-13T00:00:00.000Z'), action: 'INSERT', event_count: '3' }],
        [
          {
            id: '1',
            table_name: 'Visitors',
            action: 'INSERT',
            record_id: '1',
            changed_at: new Date('2026-12-13T12:00:00.000Z'),
            details: 'Demo activity',
          },
        ],
      ],
    } as never);

    const response = await request(app).get('/analytics/audit-summary?days=30').set(authorization('viewer'));

    expect(response.status).toBe(200);
    expect(auditSummarySchema.safeParse(response.body).success).toBe(true);
    expect(response.body.by_day).toHaveLength(1);
    expect(response.body.latest).toHaveLength(1);
    expect(response.body.by_day[0]?.event_count).toBe(3);
    expect(response.body.latest[0]?.id).toBe(1);
    expect(response.headers['cache-control']).toBe('private, no-store');
    expect(mockedExecuteProcedure).toHaveBeenCalledWith(
      'dbo.sp_GetAuditSummary',
      expect.any(Function),
    );
  });

  test('normalizes SQL bigint counts from the content funnel', async () => {
    mockedExecuteProcedure.mockResolvedValue({
      recordset: [
        {
          content_id: 1,
          title: 'Demo article',
          type: 'Article',
          status: 'Published',
          cost_spent: 120,
          visits: '127',
          signups: '27',
          bookings: '14',
          cost_per_booking: 8.57,
        },
      ],
    } as never);

    const response = await request(app).get('/analytics/funnel').set(authorization('viewer'));

    expect(response.status).toBe(200);
    expect(funnelRowSchema.array().safeParse(response.body).success).toBe(true);
    expect(response.body[0]).toMatchObject({ visits: 127, signups: 27, bookings: 14 });
  });

  test('returns only published slug content fields with short public caching', async () => {
    mockedExecuteProcedure.mockResolvedValue({
      recordset: [demoContentRow],
    } as never);

    const response = await request(app).get('/content/slug/demo-article');

    expect(response.status).toBe(200);
    expect(contentSchema.safeParse(response.body).success).toBe(true);
    expect(response.body).toMatchObject({
      slug: 'demo-article',
      summary: 'A demo summary',
      body: 'Demo body',
      disclaimer_included: true,
    });
    expect(response.headers['cache-control']).toBe(
      'public, max-age=60, stale-while-revalidate=300',
    );
    expect(mockedExecuteProcedure).toHaveBeenCalledWith(
      'dbo.sp_GetContentBySlug',
      expect.any(Function),
    );
  });

  test('does not expose draft content through the public slug endpoint', async () => {
    mockedExecuteProcedure.mockResolvedValue({
      recordset: [{ ...demoContentRow, status: 'Draft' }],
    } as never);

    const response = await request(app).get('/content/slug/demo-article');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Content not found.' });
    expect(response.headers['cache-control']).toBe('private, no-store');
  });

  test('returns the extended content fields for the content list', async () => {
    mockedExecuteProcedure.mockResolvedValue({ recordset: [demoContentRow] } as never);

    const response = await request(app).get('/content').set(authorization('admin'));

    expect(response.status).toBe(200);
    expect(contentListSchema.safeParse(response.body).success).toBe(true);
    expect(response.body[0]).toMatchObject({
      slug: 'demo-article',
      summary: 'A demo summary',
      body: 'Demo body',
      category: 'General Health',
      tags: 'demo,health',
      reading_minutes: 3,
      reviewed_by: 'Dr. A. Demo',
      disclaimer_included: true,
    });
    expect(response.headers['cache-control']).toBe('private, no-store');
    expect(mockedExecuteProcedure).toHaveBeenCalledWith('dbo.sp_ListContent');
  });

  test('rejects invalid public slugs and caches published slug lists briefly', async () => {
    const invalidResponse = await request(app).get('/content/slug/Not_A_Slug');
    expect(invalidResponse.status).toBe(400);
    expect(invalidResponse.body).toEqual({ error: 'Invalid input' });
    expect(mockedExecuteProcedure).not.toHaveBeenCalled();

    mockedExecuteProcedure.mockResolvedValue({ recordset: [{ slug: 'demo-article' }] } as never);
    const response = await request(app).get('/content/slugs');

    expect(response.status).toBe(200);
    expect(publishedSlugsSchema.safeParse(response.body).success).toBe(true);
    expect(response.headers['cache-control']).toBe(
      'public, max-age=60, stale-while-revalidate=300',
    );
    expect(mockedExecuteProcedure).toHaveBeenCalledWith('dbo.sp_ListPublishedSlugs');
  });
});
