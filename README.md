# Compliant Patient Acquisition Tracker

Cross-platform prototype for tracking demo content funnels and consent-aware lead capture. **Demo data only.** No real patient data belongs in this app.

All shell snippets in this README use **fish** syntax.

## Run locally

The monorepo includes an Express API, Next.js web app, native Expo mobile app, shared contracts, and a typed API client.

### API

```sh
npm run dev:api
```

Set `CORS_ORIGIN=http://localhost:3000,http://localhost:8081` for local web and native development.
Configure `JWT_SECRET` to a random secret of at least 32 bytes and set `ADMIN_USERNAME` and
`ADMIN_PASSWORD` for admin access. Production rejects missing/example credentials and does not
fall back to the development signing secret. Development uses an ephemeral process secret when it
is omitted, which invalidates sessions on restart. Set `TRUST_PROXY=1` only when the API receives
requests through one trusted proxy hop.

### Next.js web

Copy the web environment example and start the App Router application:

```sh
cp web/next/.env.example web/next/.env.local
npm run dev -w @cpat/web
```

The web app is available at `http://localhost:3000`. Set `API_URL` to the API URL, normally
`http://localhost:4000`, and `SITE_URL` to the public site origin. These are server runtime
settings; they are not needed during the web build.

### Mobile

```sh
npm run dev:app
```

The mobile workspace is native-only for iOS and Android. Expo web support and the mobile web Dockerfile are not included.

### Builds and tests

```sh
npm run build:packages
npm run build -w @cpat/api
npm run lint
npm run test:api
npm run build -w @cpat/web
npm run test:e2e -w @cpat/web
```

The web end-to-end suite starts its own fictional API fixture and Next.js development server. Install the matching Playwright browser once with `npx playwright install chromium`.

Phase 1 sets up SQL Server Developer edition, which is free for development and testing. Requirements: Docker Engine/Desktop with Compose v2. Copy the example environment file and set a strong local-only password:

```sh
cp .env.example .env
# Set MSSQL_SA_PASSWORD and DB_PASSWORD to the same strong local-only password.
docker compose up -d sqlserver
```

Apply the local-only database creation script first, then the four schema/data scripts in numeric
order. The scripts after `00_create_database.sql` do not select a database, so pass
`-d PatientAcquisition` to each `sqlcmd` command. The SQL Server 2022 image includes `sqlcmd`.
List the scripts explicitly; fish does not support bash-style `[1-9]` glob ranges:

```sh
set -gx MSSQL_SA_PASSWORD (grep '^MSSQL_SA_PASSWORD=' .env | cut -d= -f2-)
docker compose exec -T sqlserver /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -b -i /dev/stdin < db/00_create_database.sql
docker compose exec -T sqlserver /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -b -d PatientAcquisition -i /dev/stdin < db/01_schema.sql
docker compose exec -T sqlserver /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -b -d PatientAcquisition -i /dev/stdin < db/02_procedures.sql
docker compose exec -T sqlserver /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -b -d PatientAcquisition -i /dev/stdin < db/03_views_functions_triggers.sql
docker compose exec -T sqlserver /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -b -d PatientAcquisition -i /dev/stdin < db/04_seed.sql
```

Verify the six tables and demo record counts:

```sh
set -gx MSSQL_SA_PASSWORD (grep '^MSSQL_SA_PASSWORD=' .env | cut -d= -f2-)
docker compose exec sqlserver /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -d PatientAcquisition -Q "SELECT COUNT(*) AS dbo_tables FROM sys.tables WHERE schema_id = SCHEMA_ID(N'dbo'); SELECT (SELECT COUNT(*) FROM dbo.Content) AS content_items, (SELECT COUNT(*) FROM dbo.Leads) AS leads, (SELECT COUNT(*) FROM dbo.Visitors) AS visits, (SELECT COUNT(*) FROM dbo.Bookings) AS bookings, (SELECT COUNT(*) FROM dbo.ComplianceChecks) AS compliance_checks, (SELECT COUNT(DISTINCT rule) FROM dbo.ComplianceChecks) AS compliance_rules;"
```

The seed inserts 14 fictional content items (10 articles, two webinars, and two posts), 231 leads, and 1,402 or 1,405 visits across 90 days depending on the seed date's weekdays. It also creates bookings and eight compliance rules. To stop SQL Server while retaining its data, run `docker compose down`. To remove the local database volume as well, run `docker compose down -v`.

## Deployment

Production uses one combined Next.js/Express Azure Container App and a separate Azure SQL
database. See [docs/DEPLOY_COMBINED.md](docs/DEPLOY_COMBINED.md) for the rollout and
[docs/DEPLOY_AZURE.md](docs/DEPLOY_AZURE.md) for the database and cost constraints. Review current
allowances before deployment; never use real patient information in this prototype.

### Web and mobile

- Web: build [web/next](web/next) with `npm run build -w @cpat/web`. Set `API_URL` and `SITE_URL` in the runtime environment, not the build environment.
- Mobile: install Expo Go free on iOS or Android, run `npm run dev:app`, and scan the QR code on the same network. Set `EXPO_PUBLIC_API_URL` for the API. Native app store distribution is outside this prototype's scope.

## Screenshots

Screenshots can be added here after running the app:

- Dashboard: `docs/screenshots/dashboard.png` (placeholder)
- Content and compliance: `docs/screenshots/content.png` (placeholder)
- Lead capture and bookings: `docs/screenshots/lead-bookings.png` (placeholder)

## Assumptions and current status

### Implementation completed

- **Phase A:** `packages/shared` now contains domain types, Zod schemas, and constants. `packages/api-client` provides typed `fetch` functions through `createClient(baseUrl)`. The API imports shared contracts and the mobile app uses the API client workspace package.
- **Phase B:** The mobile workspace is native-only. Expo web configuration, web scripts/dependencies, and `apps/mobile/Dockerfile` were removed.
- **Phase C:** [web/next](web/next) uses Next.js App Router and TypeScript. Public pages list and render only published content with metadata. Admin pages cover the funnel dashboard, content create/edit, compliance/publish controls, bookings, lead capture with unchecked required consent, and audit rows. Tailwind CSS and shared UI primitives provide the interface.

- Local development uses the SQL Server `sa` login for simplicity. Production must use a restricted account and managed secrets.
- Consent is required for every stored lead. The database CHECK constraint enforces this even if a caller bypasses the API.
- Compliance checklist rule names are seeded as defaults; content can only be published after checks exist and all pass.
- Admin routes require configured credentials; demo access is read-only. Content lists support
  booking and lead workflows. All sample visitors and leads remain fictional.
- Sample visitors and leads are aggregate attribution records. Do not use the name/email fields for actual people.

## Limitations

This is a prototype using fake data only and is **NOT approved for real patient data**. Real use would require security review, legal review, and a HIPAA-eligible host with a signed BAA, plus a broader privacy and compliance assessment.

## Security

- Use fictional data only; never enter real patient information.
- Keep `.env` and other local secrets out of Git. Production must use a restricted SQL Server login, not `sa`.
- Install Gitleaks and enable the local pre-commit scan with `git config core.hooksPath .githooks`.
- Report vulnerabilities privately through [GitHub Security Advisories](https://github.com/Madn143/compliant-patient-acquisition-tracker/security/advisories/new); do not post secret values or exploit details in public issues.
- If a secret leaks, rotate or revoke it first, then coordinate cleaning it from Git history; see [SECURITY.md](SECURITY.md).
- If a secret leaks, revoke or rotate it first. Then remove it from the working tree and coordinate cleaning it from Git history; history cleanup does not invalidate a credential.
