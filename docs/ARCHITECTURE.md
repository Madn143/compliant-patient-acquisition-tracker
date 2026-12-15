# Architecture and Implementation Guide

Date: 2026-12-15

## Overview

This repository is a fake-data-only compliant patient acquisition prototype. The work summarized here was implemented across the SQL Server database, Express API, shared contracts and client, and Next.js web application.

The current working tree contains uncommitted changes. No Git commit was created.

## What was implemented

### Database

- Updated the SQL procedures in `db/02_procedures.sql`.
- Added parameterized stored-procedure workflows for content creation and updates.
- Added compliance-check upsert behavior.
- Enforced consent before lead capture and booking creation.
- Added required compliance checks before content publication.
- Added transaction, `TRY/CATCH`, rollback, and `THROW` behavior to the procedures.
- Added public submission limits for lead and visit writes:
  - 1,000 public lead/visit submissions per UTC day.
  - SQL Server application-lock coordination for the database-level limit.
- Added audit-log entries for public submissions and administrative actions.
- Preserved the existing database schema in `db/01_schema.sql`; it was not changed by this work.
- Seed data contains 14 content items (10 articles, two webinars, and two posts), 231 leads, and
  1,402 or 1,405 visits across 90 days depending on the seed date's weekdays, plus bookings and
  eight compliance rules.

### API authentication and authorization

- Added `apps/api/src/auth.ts`.
- Added HMAC-SHA256 signed access tokens.
- Added viewer and admin roles.
- Added development fallback signing secret and production `JWT_SECRET` validation.
- Added viewer-only demo access and admin credential login.
- Added:
  - `/auth/demo`
  - `/auth/login`
  - `/auth/session`
- Added middleware for:
  - authentication
  - viewer-or-admin access
  - admin-only access
  - public-write authorization
- Added constant-time credential comparison.
- Added login and public-write rate limits.
- Added configurable JSON request and public submission size limits.
- Removed wildcard CORS support; API CORS origins must be explicit.

### API application

- Updated `apps/api/src/app.ts`.
- Added Zod validation for API request inputs and database response schemas.
- Added routes for content, leads, bookings, compliance checks, visits, analytics, and audit data.
- Added parameterized stored-procedure execution only.
- Added public-write checks for viewer/demo role restrictions.
- Added 404, Zod validation, SQL error, and JSON syntax error handling.
- Added `no-store` cache behavior for API responses.
- Added security headers with Helmet.
- Added general request rate limiting.

### Database resume behavior and API configuration

The API validates `DB_CONNECTION_TIMEOUT_MS` as a positive integer and
`DB_RETRY_BUDGET_MS` as a non-negative integer (default 75,000 ms). Transient connection/login
failures retry after 2, 4, then 8 seconds, repeating the 8-second delay while the budget allows.
If the retry budget expires, the API returns HTTP 503 with `{"error":"database_waking"}` and
`Retry-After: 15`. Each transient retry writes one warning with limited error metadata. Procedures
are not automatically replayed after request execution begins.
The web server request timeout is configured by the positive integer `WEB_API_TIMEOUT_MS` (default
15,000 ms). The public site displays a retrying state while the database resumes.

Rate-limit and request-size environment variables are `RATE_LIMIT_GLOBAL_PER_MIN` (120),
`RATE_LIMIT_DEMO_LOGIN_PER_MIN` (10), `RATE_LIMIT_ADMIN_LOGIN_PER_MIN` (10),
`RATE_LIMIT_PUBLIC_WRITE_PER_MIN` (20), `PUBLIC_WRITE_MAX_BYTES` (4096), and
`JSON_BODY_LIMIT` (`32kb`). Integer settings must be positive integers; `JSON_BODY_LIMIT` accepts
a positive size such as `32kb`. These variables are also listed in `.env.example` and the Azure
deployment guide.

### Shared packages

- Updated `packages/shared/src/index.ts`.
- Added or expanded Zod schemas and TypeScript types for API data.
- Added schemas covering content, leads, bookings, compliance, dashboard KPIs, funnels, analytics, audit rows, and publication readiness.
- Updated `packages/api-client/src/index.ts`.
- Kept typed API client usage available to workspace applications.

### Next.js web application

- Added a login page and demo-login workflow.
- Added admin and demo-session provider components.
- Added HTTP-only authentication cookies.
- Added web API proxy routes for authentication and backend requests.
- Added a Next.js route that allows public visit writes through the configured API.
- Updated the admin shell for role-aware navigation and sign-in/sign-out controls.
- Updated public and admin pages to use the API and authentication behavior.
- Updated lead forms and write-access messaging for consent and read-only demo mode.
- Updated the providers and API client integration.

### Security and privacy behavior

- Lead capture requires explicit consent.
- Booking creation requires a consented lead.
- Publishing requires every required compliance rule to exist and pass.
- Public submissions are rate-limited at both the web/API and database levels.
- SQL Server consent constraints remain enforced for direct database writes.
- The `.env.example` file contains placeholders only, not real secrets.
- Demo credentials, data, and public records remain fictional.

### Tests

- Expanded API unit tests in `apps/api/src/app.test.ts`.
- Expanded public-page Playwright coverage.
- Expanded admin-page Playwright coverage.
- Updated the Playwright mock API fixture.
- Added coverage for authentication, authorization, validation, public writes, and protected admin operations.

## Modified files

### Environment and documentation

- `.env.example`
- `README.md`

### API

- `apps/api/src/app.test.ts`
- `apps/api/src/app.ts`
- `apps/api/src/auth.ts`
- `apps/api/src/db.ts`

### Web application

- `apps/web/app/(marketing)/layout.tsx`
- `apps/web/app/(marketing)/page.tsx`
- `apps/web/app/(marketing)/login/page.tsx`
- `apps/web/app/admin/bookings/page.tsx`
- `apps/web/app/admin/compliance/[id]/page.tsx`
- `apps/web/app/admin/content/page.tsx`
- `apps/web/app/admin/leads/page.tsx`
- `apps/web/app/admin/page.tsx`
- `apps/web/app/api/auth/demo/route.ts`
- `apps/web/app/api/auth/login/route.ts`
- `apps/web/app/api/auth/logout/route.ts`
- `apps/web/app/api/auth/session/route.ts`
- `apps/web/app/api/backend/[...path]/route.ts`
- `apps/web/app/api/visits/route.ts`
- `apps/web/components/admin-shell.tsx`
- `apps/web/components/auth-provider.tsx`
- `apps/web/components/demo-login-button.tsx`
- `apps/web/components/lead-form.tsx`
- `apps/web/components/login-form.tsx`
- `apps/web/components/providers.tsx`
- `apps/web/components/write-access-hint.tsx`
- `apps/web/e2e/admin-pages.spec.ts`
- `apps/web/e2e/mock-api.mjs`
- `apps/web/e2e/public-pages.spec.ts`
- `apps/web/lib/api.ts`
- `apps/web/lib/auth-cookie.ts`
- `apps/web/lib/request-limits.ts`
- `apps/web/lib/server-api.ts`

### Database

- `db/02_procedures.sql`
- `db/01_schema.sql` was reviewed and remains unchanged.

### Shared packages

- `packages/api-client/src/index.ts`
- `packages/shared/src/index.ts`

## How to run

### Install dependencies

```sh
npm install
```

### Configure local environment

Copy the example environment and replace placeholder values:

```sh
cp .env.example .env
```

Set a unique local SQL Server password, API port, CORS origin, JWT signing secret, and demo admin credentials.

### Start SQL Server

```sh
docker compose up -d sqlserver
```

Apply database scripts in numeric order as documented in `README.md`.

### Start the API

```sh
npm run dev:api
```

### Start the web application

```sh
npm run dev -w @cpat/web
```

The web application is available at `http://localhost:3000` unless configuration changes the port.

## How to test

```sh
npm run build:packages
npm run build -w @cpat/api
npm run lint
npm run test:api
npm run build -w @cpat/web
npm run test:e2e -w @cpat/web
```

Install the Chromium Playwright browser when needed:

```sh
npx playwright install chromium
```

## Verification status

- The implementation changes were inspected and summarized from the current working tree.
- API tests, the API build, and workspace lint are run as part of this change review.

## Assumptions

- The existing SQL Server database model and procedure names are the intended baseline.
- Local development is intended to use the documented demo credentials and placeholder environment values.
- Demo viewer access is read-only.
- Demo lead and visit submissions are public writes but remain subject to limits.
- Content in the prototype uses fake sample names and records only.

## What was not done

- No mobile application changes were made.
- No login, database, or other dependencies were added.
- No real patient data integration was added.
- No payments, email, analytics SDK, tracking service, or paid service was added.
- No deployment was performed.
- No Git commit was created.
- No real credential or production secret was added.
- No claim of SQL Server, API, web, lint, or Playwright test success is made unless the commands above have been run successfully.
