# Project Implementation Guide

## 1. Purpose and scope

The Compliant Patient Acquisition Tracker is a prototype for exploring how educational
healthcare content can be associated with visits, consented leads, and bookings. It includes
content review and compliance gates, funnel reporting, and a public-facing content experience.

**Fictional data only. This project is not approved for real patient or health information and
is not a production healthcare compliance solution.** The compliance checklist is a prototype
workflow, not legal or regulatory advice.

Current scope includes the database, API, shared TypeScript packages, Next.js web app, and a
native Expo app. The API and web app have Azure container deployment instructions. Mobile is a
native prototype and is not included in the Azure container deployment.

## 2. Architecture at a glance

```text
Browser ──> Next.js web app ──> Express API ──> SQL Server
                                  ▲                │
                                  │                └── Stored procedures enforce
Native Expo app ──> typed API client                 consent, compliance and audit rules

              packages/shared supplies shared types and Zod schemas
```

- **SQL Server** stores the domain data and is the source of truth for transactional business
  rules.
- **Express API** validates requests and database results, authorizes requests, and calls
  allowlisted stored procedures with named parameters.
- **Next.js web app** serves public education pages and the administration interface. It calls
  the API from the server at runtime for server-rendered public content and uses the API client
  for interactive operations.
- **Expo mobile app** is a native-only early interface that imports the shared API client.
- **Workspace packages** hold the shared domain contracts and typed HTTP API client; apps do not
  import implementation code directly from one another.

## 3. Repository layout

```text
.
├── apps/
│   ├── api/                 Express + TypeScript API, tests and API container
│   ├── web/                 Next.js App Router application and web container
│   └── mobile/              Expo Router iOS/Android prototype
├── packages/
│   ├── shared/              Domain types, Zod schemas and shared constants
│   └── api-client/          Typed fetch client used by web and mobile
├── db/
│   ├── 00_create_database.sql       Local SQL Server setup only
│   ├── 01_schema.sql                Tables, keys, constraints and indexes
│   ├── 02_procedures.sql            Transaction and reporting procedures
│   ├── 03_views_functions_triggers.sql
│   ├── 04_seed.sql                  Fictional sample records
│   └── azure/create_api_user.sql    Restricted Azure SQL API user
├── docs/
│   └── DEPLOY_AZURE.md              Azure SQL and Container Apps guide
├── .github/workflows/               Image publishing and security workflows
├── docker-compose.yml               Local SQL Server Developer container
├── package.json                     npm workspaces and root commands
└── package-lock.json                Workspace dependency lockfile
```

The main operational references are [README.md](./README.md) for local setup and commands,
[docs/DEPLOY_AZURE.md](./docs/DEPLOY_AZURE.md) for Azure deployment, and
[SECURITY.md](./SECURITY.md) for vulnerability and secret-handling guidance.

## 4. Technology and package boundaries

The repository is an npm-workspaces monorepo:

- `apps/api`: Node.js, Express, TypeScript, `mssql`, and Zod.
- `apps/web`: Next.js App Router, React, TypeScript, Tailwind CSS, Radix UI primitives, and the
  approved chart, table, form, theme, and toast libraries.
- `apps/mobile`: Expo Router, React Native, and TypeScript for native iOS/Android.
- `packages/shared`: types and runtime Zod contracts shared across applications.
- `packages/api-client`: typed HTTP methods built on `fetch`.

The API and web applications consume `@cpat/shared` and `@cpat/api-client` through workspace
dependencies. Web and mobile do not import from one another. TypeScript strictness and the
existing workspace lint/type-check commands are used; no additional dependency is required to
understand or run the documented workflows.

## 5. Data model and SQL business rules

### Tables

The schema defines six principal `dbo` tables:

| Table | Purpose |
| --- | --- |
| `Content` | Draft/published articles, webinars, and posts, including author/reviewer, slug, body, disclaimer, publication date, and spend. |
| `Visitors` | Content visits with attribution source and timestamp. |
| `Leads` | Contact submissions tied to content, including consent state and consent timestamp. |
| `Bookings` | Booking records linked to a lead. |
| `ComplianceChecks` | Pass/fail results for named content review rules. |
| `AuditLog` | Records creation, edits, publication, consent changes, and other tracked events. |

Foreign keys connect visits and leads to content and bookings to leads. Constraints enforce
content types and statuses, non-negative costs, positive reading times, unique URL-safe slugs,
unique compliance rule results per content item, and consent on stored leads. Leads are unique
per content/email pair.

### Procedures and transactional invariants

The API uses stored procedures rather than constructing SQL statements. The procedures include
draft creation and update, compliance-check saves, content publication, visit and lead capture,
booking creation, read/list operations, and analytics/audit queries. Write procedures use
transactions, `TRY/CATCH`, rollback on failure, and `THROW` for business-rule errors.

Important database-enforced rules:

- `sp_CaptureLead` refuses a lead without explicit consent and records the consent time. Public
  submissions are subject to a daily database-enforced demo limit; administrative submissions
  are marked private and do not consume that public quota.
- `sp_RecordBooking` requires an existing lead with consent.
- `sp_PublishContent` refuses publication if checks are absent, any check failed, or any of the
  required rules is missing. The required rules cover guaranteed results, patient data in ads,
  consent before contact, pay-per-referral, testimonials, doctor review, disclaimer presence, and
  permission before cold messaging.
- Draft metadata can be edited; the update procedure prevents editing content already published.
- Procedures record audit events for important mutations.

### Reporting and auditing objects

- `vw_ContentFunnel` combines content spend with visit, signup, and booking totals.
- `fn_CostPerBooking` calculates cost per booking for a content item.
- `trg_Leads_AuditConsentUpdate` writes an audit entry when a lead's consent value or consent
  date changes.

### Database setup

For local development, start the SQL Server 2022 Developer container using Compose, apply
`db/00_create_database.sql` once, then apply `db/01_schema.sql` through `db/04_seed.sql` in
order while selecting `PatientAcquisition` at connection time. Fish-shell commands and
verification queries are in [README.md](./README.md). Local `sqlcmd` uses the SQL Server image's
tools.

`db/00_create_database.sql` is local setup only. Azure SQL is already connected to the selected
database, so do not run that script there. Apply the remaining scripts to the target database in
numeric order, then use `db/azure/create_api_user.sql` with a generated password. The API should
use `cpat_api`, which is granted `EXECUTE` on `dbo`, rather than the SQL administrator account.

The seed data is fictional and includes 14 content items (10 articles, two webinars, and two
posts), 231 leads, and 1,402 or 1,405 visits across 90 days depending on the seed date's weekdays,
plus bookings and eight compliance rules.

## 6. API behavior

The API starts from `apps/api/src/index.ts`; Express middleware, routes, validation, authorization,
and response handling are in `apps/api/src/app.ts`.

### Route groups

| Routes | Access and purpose |
| --- | --- |
| `GET /health` | Public liveness response. It does not connect to SQL Server. |
| `POST /auth/demo`, `POST /auth/login`, `GET /auth/session` | Read-only demo token, configured administrator sign-in, and session details. |
| `GET /content/slugs`, `GET /content/slug/:slug` | Public published-content discovery and detail. Drafts are not returned by the public slug endpoint. |
| `GET /content`, `GET /content/:id/compliance`, `GET /content/:id/publish-readiness` | Authenticated read operations for the administration experience. |
| `POST /content`, `PUT /content/:id`, `PUT /content/:id/compliance`, `POST /content/:id/publish` | Administrator-only content and compliance changes. |
| `POST /visits`, `POST /leads` | Public demo submissions with payload validation and rate/volume limits. |
| `GET /leads`, `GET /bookings`, `GET /audit` | Authenticated administration/reporting reads. |
| `POST /bookings` | Administrator-only booking record creation. |
| `/analytics/*` | Authenticated funnel, KPI, time-series, channel, scorecard, compliance-rule, and audit-summary reporting. |

The viewer/demo role is read-only for protected administrative routes; write routes require the
administrator role. Public lead capture still requires consent, and public writes are validated
and limited. CORS origins are explicitly configured; wildcard origins are rejected. The API
validates inputs and returned database rows against shared Zod schemas. SQL Server error details
are logged server-side while clients receive generic error messages.

### Database connections and resilience

`DB_CONNECTION_TIMEOUT_MS` controls the SQL connection timeout (default: 15,000 ms and must be a
positive integer). Connection establishment makes one retry after 500 ms only for SQL error
40613 (database unavailable/resuming) or `ETIMEOUT`. Other errors are surfaced without retry.
This behavior is covered by a mocked-pool unit test.

The `TRUST_PROXY` setting controls Express proxy trust so rate limits can use the forwarded client
IP when the API is behind a trusted ingress. Configure only the proxy hop(s) actually controlled
by the deployment; do not trust arbitrary forwarding headers.

### Authentication and production guards

The API issues HMAC-SHA256 signed tokens with issuer/audience claims and role-specific expiry
(eight hours for admin, 30 minutes for viewer). Credential comparisons use constant-time
comparison. In development, an omitted signing secret is ephemeral to the process and causes
tokens to become invalid on restart.

When `NODE_ENV=production`, startup requires a non-example `JWT_SECRET` of at least 32 bytes and
non-default, non-example `ADMIN_USERNAME` and `ADMIN_PASSWORD`. Production never falls back to
the development signing secret. The web session uses HTTP-only, `SameSite=Lax` cookies; `Secure`
is enabled based on production mode, including when Azure ingress terminates TLS before the
container.

### API environment variables

Use the exact names from the root [`.env.example`](./.env.example):

| Variable | Use | Handling |
| --- | --- | --- |
| `NODE_ENV` | Runtime environment; set to `production` when deployed. | Plain |
| `PORT` | API listening and health-check port (default `4000`). | Plain |
| `DB_SERVER`, `DB_PORT`, `DB_NAME` | SQL Server host, port, and selected database. | Plain |
| `DB_USER` | SQL login; use `cpat_api` in Azure. | Plain |
| `DB_PASSWORD` | SQL login password. | Secret |
| `DB_ENCRYPT` | Enable SQL transport encryption; use `true` for Azure SQL. | Plain |
| `DB_CONNECTION_TIMEOUT_MS` | SQL connection timeout in milliseconds. | Plain |
| `CORS_ORIGIN` | Comma-separated allowed browser origins; no wildcard. | Plain |
| `TRUST_PROXY` | Express trusted proxy setting. | Plain |
| `JWT_SECRET` | Token signing secret; production minimum is 32 bytes. | Secret |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Administrator credentials; never use examples/defaults in production. | Secret |
| `MSSQL_SA_PASSWORD` | Local Compose SQL Server administrator password only. | Secret; local only |

The checked-in example contains `CHANGE_ME` placeholders. Keep actual `.env` files out of source
control and use the deployment platform's secret store outside local development.

## 7. Web application

The web app uses Next.js App Router and has public marketing/education routes plus admin routes.

### Pages and workflows

- **Public:** home, about, privacy, published-content list, and published-content detail.
- **Sign-in:** administrator login and read-only demo access.
- **Admin:** dashboard; content list/create/edit; compliance readiness and publishing; lead
  capture/listing; booking creation/listing; and audit review.
- **Content detail:** reviewed-by/review-date information, disclaimer, safe Markdown rendering,
  and a consent-aware lead form.
- **Dashboard:** funnel KPIs, ranges/time series, channel/content scorecards, and charts/tables.

Public content filters are URL-driven. Draft content is excluded from public pages and unknown or
unpublished slugs resolve to a not-found page. The interface includes theme switching, responsive
layouts, accessible controls, and a persistent fictional-data notice.

### Data loading, caching, and runtime configuration

Server components request public content from the API using `API_URL`. Public content and slug
responses use Next.js runtime fetch caching/revalidation tags; mutations can invalidate the
relevant tags. Admin/client operations use the typed API client and the web session token.

The web Docker build uses Next.js standalone output and does not require the API to be running.
API-dependent pages and metadata resolve at runtime; there are no API calls in
`generateStaticParams`. Runtime dynamic routes remain enabled. `API_URL` and `SITE_URL` are
server runtime variables, not build arguments and not `NEXT_PUBLIC_*` values.

| Variable | Use | Handling |
| --- | --- | --- |
| `API_URL` | Internal API base URL used by the web server. Defaults to `http://localhost:4000` in development and must be set explicitly in production. | Plain |
| `SITE_URL` | Public site origin for metadata base, canonical links, sitemap, robots, and social metadata. | Plain |
| `NODE_ENV`, `PORT` | Node runtime and listening port (default `3000`). | Plain |

The web container has no application secret requirement of its own; its authentication cookie is
HTTP-only and production-secure.

## 8. Native mobile application

`apps/mobile` is an Expo Router / React Native iOS and Android prototype. Current routes include a
dashboard, content list/editor, content compliance detail, lead form, bookings, and audit view.
It imports `@cpat/api-client`; `EXPO_PUBLIC_API_URL` selects the API endpoint and is public app
configuration, not a secret.

Mobile web support and a mobile Docker image are not included. The current mobile shell is not a
complete authenticated administration client: protected API calls require a valid role token, and
the mobile screens do not provide the web app's complete sign-in/session flow. Treat these screens
as an early prototype rather than a deployable mobile product.

## 9. Containers and Azure deployment

### API and web images

Both Dockerfiles use multi-stage Node.js Alpine builds and run as the unprivileged `node` user.
The API runtime installs production workspace dependencies only, listens on `PORT`, and has a
`/health` Docker health check. The web image uses Next standalone output, listens on `PORT`, and
checks `/manifest.webmanifest`. The root `.dockerignore` excludes environment files, Git data,
dependency folders, tests, and end-to-end files from build context.

Build from the repository root:

```sh
docker build -f apps/api/Dockerfile -t cpat-api .
docker build -f apps/web/Dockerfile -t cpat-web .
```

### Image publishing

`.github/workflows/api-image.yml` and `.github/workflows/web-image.yml` build and push
`ghcr.io/<owner>/cpat-api` and `ghcr.io/<owner>/cpat-web`. They run for matching application,
shared-package, or root-lockfile changes on `main`, and support manual dispatch. Each publishes
`latest` and commit-SHA tags. Workflow permissions are limited to contents read and packages
write, and registry login uses the workflow `GITHUB_TOKEN`.

### Azure shape

The deployment guide describes a free-offer Azure SQL database and Azure Container Apps
Consumption environment, subject to current eligibility, grants, billing, and regional
availability:

1. Apply the four schema/procedure/reporting/seed scripts to the already-selected Azure SQL
   database, then create the restricted `cpat_api` user.
2. Deploy the API container with **internal ingress** and production secrets/configuration.
3. Deploy the web container in the same environment with **external ingress** and runtime
   `API_URL`/`SITE_URL`.
4. Configure the SQL firewall/network so only the required API egress path can reach the database.
5. Verify health probes, website metadata, authentication cookie flags, restricted database
   access, viewer read-only behavior, and that all data remains fictional.

Read [docs/DEPLOY_AZURE.md](./docs/DEPLOY_AZURE.md) before provisioning resources. Free-tier
eligibility and allowances can change, and usage beyond current free grants can incur charges.

## 10. Development and verification

Install dependencies from the repository root with `npm ci`. Useful commands:

```sh
npm run build:packages
npm run dev:api
npm run dev -w @cpat/web
npm run dev:app
npm run lint
npm run test:api
npm run build -w @cpat/api
npm run build -w @cpat/web
npm run test:e2e -w @cpat/web -- --workers=1
```

The API tests cover connection retry behavior, health without database access, production
configuration guards, role enforcement, consent/compliance error handling, generic client errors,
and API/database response validation. The web Playwright suite covers public and admin workflows,
accessibility checks, and responsive layouts. Install its browser once with
`npx playwright install chromium`.

The end-to-end mock API keeps mutable fixture state. The recorded full-suite verification passed
with one worker; parallel runs have shown intermittent failures, so use `--workers=1` for the
reliable documented run.

## 11. Important limitations and non-goals

- **Never enter real patient information.** This project is not approved for PHI or real patient
  acquisition workflows.
- The compliance checklist is an implementation example, not certification or a substitute for
  counsel, clinical review, or a formal compliance program.
- Local Docker Compose runs SQL Server Developer edition for development/testing only. Production
  must use a restricted SQL account and secure secret management.
- The API and web have container workflows; this guide does not provide mobile release or store
  distribution.
- This project intentionally does not add login providers, payments, email, tracking services, or
  analytics vendors.
- Azure free offers are conditional and usage is not guaranteed to remain free; review billing
  before deployment.
