import { createServer } from 'node:http';

const demoItems = [
  {
    id: 1,
    title: 'Everyday habits for managing type 2 diabetes',
    type: 'Article',
    author_doctor: 'Dr. A. Demo',
    slug: 'everyday-habits-for-managing-type-2-diabetes',
    summary: 'General education about everyday routines and questions to discuss with a clinician.',
    body: [
      '## About this topic',
      '',
      'This is fictional general education with **no treatment promises**.',
      '',
      '### Everyday routines',
      '',
      '- Keep notes about questions.',
      '- Ask a qualified clinician for personal guidance.',
      '',
      '<img src=x onerror=alert(1)>',
      '',
      'Demo content for a software prototype. This is not medical advice.',
    ].join('\n'),
    category: 'Diabetes',
    tags: 'education,habits',
    reading_minutes: 4,
    reviewed_by: 'Dr. A. Demo',
    last_reviewed: '2026-10-10',
    disclaimer_included: true,
    status: 'Published',
    publish_date: '2026-10-01',
    cost_spent: 0,
  },
  {
    id: 2,
    title: 'Understanding blood pressure numbers',
    type: 'Article',
    author_doctor: 'Dr. B. Sample',
    slug: 'understanding-blood-pressure-numbers',
    summary: 'A plain-language overview of common blood pressure terms.',
    body: '## The numbers\n\nA general educational introduction.\n\nDemo content for a software prototype. This is not medical advice.',
    category: 'Heart Health',
    tags: 'education,heart',
    reading_minutes: 3,
    reviewed_by: 'Dr. B. Sample',
    last_reviewed: '2026-10-11',
    disclaimer_included: true,
    status: 'Published',
    publish_date: '2026-10-02',
    cost_spent: 0,
  },
  ...Array.from({ length: 5 }, (_, index) => ({
    id: index + 3,
    title: `Demo learning topic ${index + 3}`,
    type: index === 4 ? 'Webinar' : 'Post',
    author_doctor: 'Dr. C. Example',
    slug: `demo-learning-topic-${index + 3}`,
    summary: 'Fictional content for public page smoke testing.',
    body: '## Overview\n\nGeneral education for this prototype.\n\nDemo content for a software prototype. This is not medical advice.',
    category: index % 2 ? 'Sleep' : 'General Health',
    tags: 'demo,education',
    reading_minutes: 2,
    reviewed_by: 'Dr. C. Example',
    last_reviewed: '2026-10-12',
    disclaimer_included: true,
    status: 'Published',
    publish_date: '2026-10-03',
    cost_spent: 0,
  })),
  {
    id: 8,
    title: 'Unpublished draft must not appear',
    type: 'Article',
    author_doctor: 'Dr. D. Fake',
    slug: 'unpublished-draft-no-access',
    summary: 'Private draft test fixture.',
    body: '',
    category: 'General Health',
    tags: '',
    reading_minutes: 1,
    reviewed_by: 'Dr. D. Fake',
    last_reviewed: null,
    disclaimer_included: false,
    status: 'Draft',
    publish_date: null,
    cost_spent: 0,
  },
];

const complianceRules = [
  'No guaranteed results',
  'No patient data in ads',
  'Consent before contact',
  'No pay-per-referral',
  'No misleading testimonials',
  'Doctor-reviewed',
  'Disclaimer present',
  'No cold messaging without permission',
];
const complianceRows = demoItems.flatMap((item) =>
  complianceRules.map((rule) => ({
    id: item.id * 10 + complianceRules.indexOf(rule) + 1,
    content_id: item.id,
    rule,
    passed: item.id === 8 || item.id === 9 ? rule !== 'Doctor-reviewed' : item.status === 'Published',
    checked_at: '2026-12-10T12:00:00.000Z',
  })),
);
const leadRows = [{
  id: 1,
  content_id: 1,
  name: 'Taylor Example',
  email: 'taylor@example.com',
  consent_given: true,
  consent_date: '2026-12-10T12:00:00.000Z',
  created_at: '2026-12-10T12:00:00.000Z',
}];
const bookingRows = [{ id: 1, lead_id: 1, booking_date: '2026-12-11T12:00:00.000Z' }];
const auditRows = Array.from({ length: 35 }, (_, index) => {
  const changedAt = new Date(Date.now() - index * 86_400_000);
  return {
    id: 35 - index,
    table_name: index % 2 === 0 ? 'Content' : 'Leads',
    action: index % 3 === 0 ? 'INSERT' : 'UPDATE',
    record_id: String(100 - index),
    changed_at: changedAt.toISOString(),
    details: index % 2 === 0 ? 'Fictional demo event.' : null,
  };
});
let nextContentId = 20;
let nextLeadId = 2;
let nextBookingId = 2;
let nextComplianceId = 100;
let wakingRequestsRemaining = 0;
const authTokens = new Map([
  ['e2e-viewer-token', 'viewer'],
  ['e2e-admin-token', 'admin'],
]);

function readJson(request) {
  return new Promise((resolve, reject) => {
    let payload = '';
    request.on('data', (chunk) => { payload += chunk; });
    request.on('end', () => {
      try {
        resolve(payload ? JSON.parse(payload) : {});
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    request.on('error', reject);
  });
}

function sendJson(response, status, value) {
  response.writeHead(status).end(JSON.stringify(value));
}

const scorecard = [
  ...demoItems.map((item, index) => ({
    content_id: item.id,
    title: item.title,
    type: item.type,
    status: item.status,
    slug: item.slug,
    visits: 32 - index,
    leads: 12 - Math.min(index, 9),
    bookings: 5 - Math.min(index, 4),
    compliance_checks: item.status === 'Draft' ? 2 : 2,
    failed_checks: item.status === 'Draft' ? 1 : 0,
    compliance_score: item.status === 'Draft' ? 50 : index === 1 ? 100 : 90,
  })),
  ...Array.from({ length: 4 }, (_, index) => ({
    content_id: index + 9,
    title: `Scorecard test content ${index + 9}`,
    type: index % 2 ? 'Post' : 'Article',
    status: 'Published',
    slug: `scorecard-test-content-${index + 9}`,
    visits: 8 + index,
    leads: 3 + index,
    bookings: index,
    compliance_checks: 2,
    failed_checks: 0,
    compliance_score: 90 + index,
  })),
];

const funnel = scorecard.map((item, index) => ({
  content_id: item.content_id,
  title: item.title,
  type: item.type,
  status: item.status,
  cost_spent: item.content_id === 2 ? 20 : 100 + index * 10,
  visits: item.visits,
  signups: item.leads,
  bookings: item.content_id === 2 ? 4 : item.bookings,
  cost_per_booking: item.content_id === 2 ? 5 : item.bookings > 0 ? (100 + index * 10) / item.bookings : null,
}));

function daysFor(requestUrl) {
  const parsed = Number.parseInt(requestUrl.searchParams.get('days') ?? '90', 10);
  return parsed === 7 || parsed === 30 ? parsed : 90;
}

function makeSeries(days) {
  const today = new Date();
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (days - index - 1));
    return {
      activity_date: date.toISOString().slice(0, 10),
      visits: 10 + (index % 5),
      leads: index % 3 === 0 ? 2 : 1,
      bookings: index % 4 === 0 ? 1 : 0,
    };
  });
}

const rules = ['Educational disclaimer included', 'No guaranteed outcomes'];
const ruleMatrix = scorecard.flatMap((item) =>
  rules.map((rule, index) => ({
    content_id: item.content_id,
    title: item.title,
    rule,
    passed: item.status === 'Draft' && index === 0 ? false : true,
    pass_rate_percent: index === 0 ? 90 : 100,
  })),
);

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://127.0.0.1:4318');
  response.setHeader('Content-Type', 'application/json');
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (request.method === 'OPTIONS') {
    response.writeHead(204).end();
    return;
  }

  if (request.method === 'POST' && url.pathname === '/__mock/wake') {
    void readJson(request).then((body) => {
      wakingRequestsRemaining = Number.isInteger(body.count) && body.count > 0 ? body.count : 0;
      sendJson(response, 200, { wakingRequestsRemaining });
    }).catch(() => sendJson(response, 400, { error: 'Invalid request.' }));
    return;
  }

  if (url.pathname === '/content/slugs' && wakingRequestsRemaining > 0) {
    wakingRequestsRemaining -= 1;
    response.writeHead(503, { 'Retry-After': '1' }).end(JSON.stringify({ error: 'database_waking' }));
    return;
  }

  if (request.method === 'GET' && url.pathname === '/health') {
    response.writeHead(200).end(JSON.stringify({ status: 'ok', demoDataOnly: true }));
    return;
  }

  if (request.method === 'POST' && url.pathname === '/auth/demo') {
    sendJson(response, 200, { access_token: 'e2e-viewer-token', role: 'viewer', expires_in: 1800 });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/auth/login') {
    sendJson(response, 200, { access_token: 'e2e-admin-token', role: 'admin', expires_in: 28800 });
    return;
  }

  if (request.method === 'GET' && url.pathname === '/auth/session') {
    const token = request.headers.authorization?.replace(/^Bearer /i, '');
    const role = authTokens.get(token);
    sendJson(response, role ? 200 : 401, role ? { role, expires_at: Math.floor(Date.now() / 1000) + 1800 } : { error: 'Authentication required' });
    return;
  }

  if (request.method === 'GET' && url.pathname === '/content/slugs') {
    response.writeHead(200).end(JSON.stringify(demoItems.filter((item) => item.status === 'Published').map((item) => item.slug)));
    return;
  }

  if (request.method === 'GET' && url.pathname === '/content') {
    response.writeHead(200).end(JSON.stringify(demoItems));
    return;
  }

  if (request.method === 'GET' && url.pathname === '/leads') {
    response.writeHead(200).end(JSON.stringify([...leadRows].sort((a, b) => b.id - a.id)));
    return;
  }

  if (request.method === 'GET' && url.pathname === '/bookings') {
    response.writeHead(200).end(JSON.stringify([...bookingRows].sort((a, b) => b.id - a.id)));
    return;
  }

  if (request.method === 'GET' && url.pathname === '/audit') {
    response.writeHead(200).end(JSON.stringify(auditRows));
    return;
  }

  const complianceMatch = /^\/content\/(\d+)\/compliance$/.exec(url.pathname);
  if (request.method === 'GET' && complianceMatch) {
    const contentId = Number(complianceMatch[1]);
    response.writeHead(200).end(JSON.stringify(complianceRows.filter((row) => row.content_id === contentId)));
    return;
  }

  const readinessMatch = /^\/content\/(\d+)\/publish-readiness$/.exec(url.pathname);
  if (request.method === 'GET' && readinessMatch) {
    const contentId = Number(readinessMatch[1]);
    const failedRules = complianceRows
      .filter((row) => row.content_id === contentId && !row.passed)
      .map((row) => ({ rule: row.rule, status: 'Failed' }));
    sendJson(response, 200, failedRules);
    return;
  }
  if (request.method === 'GET' && url.pathname === '/analytics/kpis') {
    response.writeHead(200).end(JSON.stringify({
      visits: 120,
      leads: 42,
      bookings: 12,
      published_items: 7,
      average_compliance_score: 92.5,
      published_items_with_failing_checks: 0,
    }));
    return;
  }

  if (request.method === 'GET' && url.pathname === '/analytics/timeseries') {
    response.writeHead(200).end(JSON.stringify(makeSeries(daysFor(url))));
    return;
  }

  if (request.method === 'GET' && url.pathname === '/analytics/channels') {
    response.writeHead(200).end(JSON.stringify([
      { type: 'Article', visits: 70, leads: 24, bookings: 7, lead_rate_percent: 34.29, booking_rate_percent: 29.17 },
      { type: 'Webinar', visits: 35, leads: 14, bookings: 4, lead_rate_percent: 40, booking_rate_percent: 28.57 },
      { type: 'Post', visits: 15, leads: 4, bookings: 1, lead_rate_percent: 26.67, booking_rate_percent: 25 },
    ]));
    return;
  }

  if (request.method === 'GET' && url.pathname === '/analytics/scorecard') {
    response.writeHead(200).end(JSON.stringify(scorecard));
    return;
  }

  if (request.method === 'GET' && url.pathname === '/analytics/rule-matrix') {
    response.writeHead(200).end(JSON.stringify(ruleMatrix));
    return;
  }

  if (request.method === 'GET' && url.pathname === '/analytics/audit-summary') {
    const today = new Date().toISOString().slice(0, 10);
    response.writeHead(200).end(JSON.stringify({
      by_day: [
        { audit_date: today, action: 'UPDATE', event_count: 3 },
        { audit_date: today, action: 'INSERT', event_count: 2 },
      ],
      latest: [
        { id: 3, table_name: 'Leads', action: 'INSERT', record_id: '3', changed_at: `${today}T10:00:00.000Z`, details: 'Demo consent recorded.' },
        { id: 2, table_name: 'Content', action: 'UPDATE', record_id: '2', changed_at: `${today}T09:00:00.000Z`, details: null },
        { id: 1, table_name: 'Content', action: 'INSERT', record_id: '1', changed_at: `${today}T08:00:00.000Z`, details: 'Fictional content created.' },
      ],
    }));
    return;
  }

  if (request.method === 'GET' && url.pathname === '/analytics/funnel') {
    response.writeHead(200).end(JSON.stringify(funnel));
    return;
  }

  const slugMatch = /^\/content\/slug\/([^/]+)$/.exec(url.pathname);
  if (request.method === 'GET' && slugMatch) {
    const slug = decodeURIComponent(slugMatch[1]);
    const item = demoItems.find((content) => content.slug === slug && content.status === 'Published');
    response.writeHead(item ? 200 : 404).end(JSON.stringify(item ?? { error: 'Content not found.' }));
    return;
  }

  if (request.method === 'POST' && url.pathname === '/visits') {
    request.resume();
    response.writeHead(201).end(JSON.stringify({ id: 1 }));
    return;
  }

  if (
    (request.method === 'POST' && ['/content', '/leads', '/bookings'].includes(url.pathname)) ||
    (request.method === 'PUT' && (/^\/content\/\d+$/.test(url.pathname) || complianceMatch))
  ) {
    void readJson(request).then((body) => {
      if (request.method === 'POST' && url.pathname === '/content') {
        const content = {
          ...body,
          id: nextContentId++,
          disclaimer_included: false,
          status: 'Draft',
          publish_date: null,
        };
        demoItems.unshift(content);
        sendJson(response, 201, { id: content.id });
        return;
      }
      if (request.method === 'PUT' && /^\/content\/\d+$/.test(url.pathname)) {
        const id = Number(url.pathname.split('/')[2]);
        const content = demoItems.find((item) => item.id === id);
        if (!content || content.status !== 'Draft') {
          sendJson(response, 400, { error: 'Request could not be completed.' });
          return;
        }
        Object.assign(content, body);
        sendJson(response, 200, { updated: true });
        return;
      }
      if (request.method === 'PUT' && complianceMatch) {
        const contentId = Number(complianceMatch[1]);
        for (const check of body) {
          const current = complianceRows.find((row) => row.content_id === contentId && row.rule === check.rule);
          if (current) Object.assign(current, check);
          else complianceRows.push({
            id: nextComplianceId++,
            content_id: contentId,
            ...check,
            checked_at: new Date().toISOString(),
          });
        }
        sendJson(response, 200, { saved: body.length });
        return;
      }
      if (request.method === 'POST' && url.pathname === '/leads') {
        if (body.consent_given !== true) {
          sendJson(response, 400, { error: 'Request could not be completed.' });
          return;
        }
        const now = new Date().toISOString();
        const lead = {
          ...body,
          id: nextLeadId++,
          consent_date: now,
          created_at: now,
        };
        leadRows.unshift(lead);
        sendJson(response, 201, { id: lead.id });
        return;
      }
      if (request.method === 'POST' && url.pathname === '/bookings') {
        const lead = leadRows.find((item) => item.id === body.lead_id && item.consent_given);
        if (!lead) {
          sendJson(response, 400, { error: 'Request could not be completed.' });
          return;
        }
        const booking = {
          id: nextBookingId++,
          lead_id: lead.id,
          booking_date: new Date().toISOString(),
        };
        bookingRows.unshift(booking);
        sendJson(response, 201, { id: booking.id });
        return;
      }
    }).catch(() => sendJson(response, 400, { error: 'Invalid request.' }));
    return;
  }

  const publishMatch = /^\/content\/(\d+)\/publish$/.exec(url.pathname);
  if (request.method === 'POST' && publishMatch) {
    const contentId = Number(publishMatch[1]);
    const content = demoItems.find((item) => item.id === contentId);
    const checks = complianceRows.filter((row) => row.content_id === contentId);
    if (!content || checks.length < complianceRules.length || checks.some((row) => !row.passed)) {
      sendJson(response, 400, { error: 'Request could not be completed.' });
      return;
    }
    sendJson(response, 200, { published: true });
    return;
  }

  response.writeHead(404).end(JSON.stringify({ error: 'Not found.' }));
});

server.listen(4318, '127.0.0.1');
