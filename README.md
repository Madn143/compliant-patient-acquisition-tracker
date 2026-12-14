# Compliant Patient Acquisition Tracker

Cross-platform prototype for tracking demo content funnels and consent-aware lead capture. **Demo data only.** No real patient data belongs in this app.

All shell snippets in this README use **bash**. If you use fish, run `bash` first, then execute the snippets.

## Run locally

The monorepo includes an Express API, Next.js web app, native Expo mobile app, shared contracts, and a typed API client.

### API

```sh
npm run dev:api
```

Set `CORS_ORIGIN=http://localhost:3000,http://localhost:8081` for local web and native development.

### Next.js web

Copy the web environment example and start the App Router application:

```sh
cp apps/web/.env.example apps/web/.env.local
npm run dev -w @cpat/web
```

The web app is available at `http://localhost:3000`. Set `NEXT_PUBLIC_API_URL` to the API URL, normally `http://localhost:4000`.
Set `NEXT_PUBLIC_SITE_URL` to the public site origin; it defaults to `http://localhost:3000`.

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

### Lighthouse (free local run)

Start the web app and API as described above, then open a public page in Chrome or Chromium. Open Developer Tools, choose **Lighthouse**, select **Performance**, **Accessibility**, **Best Practices**, and **SEO**, then generate a mobile report (and repeat for desktop if useful). Aim for 90+ in each category; results vary with local hardware and API availability, and scores are targets rather than guarantees. No Lighthouse service or paid account is required.

Phase 1 sets up SQL Server Developer edition, which is free for development and testing. Requirements: Docker Engine/Desktop with Compose v2. Copy the example environment file and set a strong local-only password:

```sh
cp .env.example .env
# Set MSSQL_SA_PASSWORD and DB_PASSWORD to the same strong local-only password.
docker compose up -d sqlserver
```

Apply all four database scripts in numeric order. The SQL Server 2022 image includes `sqlcmd`:

```sh
set -a; . ./.env; set +a
docker compose exec -T sqlserver /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -b -i /dev/stdin < db/01_schema.sql
docker compose exec -T sqlserver /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -b -i /dev/stdin < db/02_procedures.sql
docker compose exec -T sqlserver /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -b -i /dev/stdin < db/03_views_functions_triggers.sql
docker compose exec -T sqlserver /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -b -i /dev/stdin < db/04_seed.sql
```

Verify the six tables and demo record counts:

```sh
set -a; . ./.env; set +a
docker compose exec sqlserver /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -d PatientAcquisition -Q "SELECT COUNT(*) AS dbo_tables FROM sys.tables WHERE schema_id = SCHEMA_ID(N'dbo'); SELECT (SELECT COUNT(*) FROM dbo.Content) AS content_items, (SELECT COUNT(*) FROM dbo.Leads) AS leads, (SELECT COUNT(*) FROM dbo.Visitors) AS visits, (SELECT COUNT(*) FROM dbo.Bookings) AS bookings, (SELECT COUNT(*) FROM dbo.ComplianceChecks) AS compliance_checks, (SELECT COUNT(DISTINCT rule) FROM dbo.ComplianceChecks) AS compliance_rules;"
```

The seed contains fictional records only: 10 content items, 50 leads, 120 visits, bookings, and eight compliance rules. To stop SQL Server while retaining its data, run `docker compose down`. To remove the local database volume as well, run `docker compose down -v`.

## Deployment options

These are optional free-tier paths; verify current limits, eligibility, regional availability, and possible overage charges before deploying because free plans change. Never put real patient information in this prototype.

### API and SQL Server

1. Create an API Web Service on Render from this repository using Docker, with repository root as the build context and `apps/api/Dockerfile` as the Dockerfile path. Set `PORT=4000`, `DB_SERVER`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=PatientAcquisition`, `DB_ENCRYPT=true`, and `CORS_ORIGIN` to your deployed web origin. The free Render service may sleep while idle, causing a cold start. Render lists current free web-service limits in its [free deployment documentation](https://render.com/docs/free).
2. For SQL Server, a possible new-account option is Amazon RDS SQL Server Express under the AWS Free Plan, where currently eligible accounts may receive free usage. AWS currently limits the relevant RDS free-plan engine list to SQL Server Express and qualifying micro instance classes; confirm the terms in the [AWS RDS Free Tier page](https://aws.amazon.com/rds/free/) before creating resources. Choose SQL Server Express, create the `PatientAcquisition` database, then run the numbered scripts with a SQL Server client. Set the database security group to permit access from the API host's documented egress addresses and restrict the source as tightly as the platform allows. This network setup may not be practical on every free Render configuration; use a free host/network combination that can securely reach the database, or keep both services local. A payment method or charges for storage, backups, traffic, or resources outside the free allowance may apply.
3. Configure the Render environment variables from the database endpoint and Render URL. Do not expose SQL Server broadly to the public internet. Apply scripts in order and use a restricted database login for the API rather than `sa` for any shared deployment.

If the RDS free plan or Render-to-RDS networking is unavailable, Azure SQL Database's free tier is a hosted SQL Server-compatible fallback with recurring monthly limits. Create the database and confirm the current allowance in the [Azure SQL free tier documentation](https://learn.microsoft.com/azure/azure-sql/database/free-tier). Connect a SQL client directly to that database and run each script in order after removing the `CREATE DATABASE`/`USE PatientAcquisition` statements (Azure SQL Database selects the database at connection time). Keep the API's `DB_ENCRYPT=true` and set `DB_SERVER` to the Azure SQL host. Configure the firewall to permit the API host's outbound addresses. Select the free allowance's auto-pause-at-limit behavior where available and monitor usage so the fallback stays within its free quota.

### Web and mobile

- Web: build [apps/web](apps/web) with `npm run build -w @cpat/web` and deploy the Next.js application to a compatible free host. Set `NEXT_PUBLIC_API_URL` in the build environment.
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
- **Phase C:** [apps/web](apps/web) uses Next.js App Router and TypeScript. Public pages list and render only published content with metadata. Admin pages cover the funnel dashboard, content create/edit, compliance/publish controls, bookings, lead capture with unchecked required consent, and audit rows. Tailwind CSS and shared UI primitives provide the interface.

- Local development uses the SQL Server `sa` login for simplicity. Production must use a restricted account and managed secrets.
- Consent is required for every stored lead. The database CHECK constraint enforces this even if a caller bypasses the API.
- Compliance checklist rule names are seeded as defaults; content can only be published after checks exist and all pass.
- A content list is exposed to support booking/lead workflows; the prototype currently does not implement authentication or roles.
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
