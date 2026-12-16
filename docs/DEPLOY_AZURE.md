# Azure Deployment

This guide deploys the fictional-data-only API and web app to Azure Container Apps with an Azure
SQL Database free-tier database. It is an educational prototype, not approved for real patient
information.

Azure free offers and allowances can change and depend on subscription and region eligibility.
Review the current [Azure SQL Database free offer](https://learn.microsoft.com/azure/azure-sql/database/free-tier)
and [Azure Container Apps billing](https://learn.microsoft.com/azure/container-apps/billing) before
creating resources. Stay within the applicable free allowances, select the Consumption plan, and
monitor usage and billing. Usage beyond free allowances can incur charges.

At the time this guide was written, Microsoft's pages describe an Azure SQL allowance of up to
100,000 vCore-seconds, 32 GB of data, and 32 GB of backup storage per eligible database each month,
and up to 10 eligible databases per subscription. The Container Apps Consumption grant currently
includes 180,000 vCPU-seconds, 360,000 GiB-seconds, and 2 million requests per subscription per
month. Confirm current eligibility, grants, billing behavior, networking, and region availability
before relying on these amounts.

## 1. Create the Azure SQL database

1. In the Azure portal, create an Azure SQL logical server and a database using the Azure SQL
   Database free offer, if it is available for your subscription. Select the free offer and its
   applicable usage-limit behavior. Current published limits include monthly compute and storage
   allowances; verify those values in the linked offer before deployment. Confirm specifically
   that exhausting the free offer's limit causes auto-pause rather than continued usage for charges.
2. Before deploying the API, open the SQL server's **Networking** page and enable **Allow Azure
   services and resources to access this server** so Container Apps can connect to Azure SQL.
   This setting is broader than pinning the Container Apps outbound IP addresses. Mitigate that
   broader reachability with the EXECUTE-only `cpat_api` user, a long unique password, and
   synthetic-only data. Do not use the database administrator account from the API.
3. Connect directly to the new database and apply these scripts in order:
   `db/01_schema.sql`, `db/02_procedures.sql`, `db/03_views_functions_triggers.sql`, and
   `db/04_seed.sql`. Do **not** run `db/00_create_database.sql`; it is local SQL Server setup only.
   The remaining scripts do not issue `USE`, so the SQL connection selects the database.
4. As the database administrator, create the restricted API user. Replace the placeholder in
   `db/azure/create_api_user.sql` with a unique, generated password before applying it:

   ```sql
   CREATE USER cpat_api WITH PASSWORD = '<your-generated-unique-password>';
   GRANT EXECUTE ON SCHEMA::dbo TO cpat_api;
   ```

   The API connects as `cpat_api` and executes stored procedures. Do not configure the API with the
   SQL administrator account.

## 2. Publish the container images

The GitHub Actions workflows build and publish `ghcr.io/<owner>/cpat-api` and
`ghcr.io/<owner>/cpat-web`, each with `latest` and commit-SHA tags:

- API: `.github/workflows/api-image.yml`
- Web: `.github/workflows/web-image.yml`

They run on pushes to `main` for their application, shared package, or root lockfile changes, and
support manual dispatch. The workflows use the repository `GITHUB_TOKEN`; their permissions are
limited to repository contents read and package write.

Set both GHCR packages to public if you want Container Apps to pull without registry credentials.
Otherwise, configure GHCR read credentials in Container Apps secrets; do not put a token in image
configuration or source files.

To build locally from the repository root:

```sh
docker build -f apps/api/Dockerfile -t cpat-api .
docker build -f apps/web/Dockerfile -t cpat-web .
```

The web build does not contact the API. `API_URL` and `SITE_URL` are read at runtime and must not
be supplied as build arguments.

## 3. Create a Container Apps environment

1. Create a **Standard (workload profiles)** Azure Container Apps environment in a supported region
   with public network reachability (not an internal-only environment). Use the Consumption
   workload profile/plan; do not select Express. The apps' individual ingress settings below
   control which app is reachable publicly.
2. Avoid dedicated workload profiles or optional paid monitoring resources for this free-tier
   prototype. Review the current billing page and configure budget/usage alerts where available.
3. Keep the API and web apps in the same environment. Azure Container Apps supports internal
   service discovery between apps in one environment; see [app-to-app communication](https://learn.microsoft.com/azure/container-apps/connect-apps).

## 4. Deploy the API with internal ingress

Create a Container App from `ghcr.io/<owner>/cpat-api:<commit-sha>` (or `:latest`) with:

- Ingress: **Internal**; target port `4000`; HTTP transport.
- Health probe path: `/health`. The API health endpoint does not query SQL Server.
- `PORT=4000`, `NODE_ENV=production`.
- `DB_SERVER=<azure-sql-server-host>`, `DB_PORT=1433`, `DB_USER=cpat_api`,
  `DB_NAME=<azure-sql-database-name>`, `DB_ENCRYPT=true`.
- `DB_CONNECTION_TIMEOUT_MS=15000` and `DB_RETRY_BUDGET_MS=75000`; transient SQL connection
  failures retry with 2s, 4s, then 8s delays within the retry budget. If the database remains
  unavailable, the API responds with HTTP 503, `{"error":"database_waking"}`, and
  `Retry-After: 15`.
- `WEB_API_TIMEOUT_MS=15000` limits web server API requests; it must be a positive integer.
- Suggested starting rate limits for this topology, where the API sees requests from the web
  container: `RATE_LIMIT_GLOBAL_PER_MIN=600`, `RATE_LIMIT_DEMO_LOGIN_PER_MIN=60`, and
  `RATE_LIMIT_PUBLIC_WRITE_PER_MIN=120`. Leave `RATE_LIMIT_ADMIN_LOGIN_PER_MIN` at its default.
- `TRUST_PROXY=1` when using the Container Apps ingress proxy as the trusted hop; otherwise use
  `0`. Do not trust unverified forwarding headers.
- `CORS_ORIGIN=https://<web-app-origin>` using the web app's final public origin.

Configure these secret values as **Container Apps secrets**, then reference them as environment
variables. Set the plain configuration values directly as environment variables:

- `DB_PASSWORD`: generated password for the `cpat_api` database user.
- `JWT_SECRET`: unique random secret of at least 32 bytes.
- `ADMIN_USERNAME`: unique administrator username.
- `ADMIN_PASSWORD`: unique strong administrator password.

Production startup rejects a missing, short, or example `JWT_SECRET`, and rejects default or
placeholder admin credentials. Never use `.env.example` values in Azure.

After creation, obtain the API app's internal name/FQDN from Container Apps. Apps in the same
environment can address an internal app by its short name, for example `http://cpat-api`.

## 5. Deploy the web app with external ingress

Create a Container App from `ghcr.io/<owner>/cpat-web:<commit-sha>` (or `:latest`) in the **same**
environment with:

- Ingress: **External**; target port `3000`; HTTP transport. Azure terminates public TLS at its
  ingress.
- Health probe path: `/manifest.webmanifest`.
- `NODE_ENV=production`, `PORT=3000`.
- `API_URL=https://<api-app-name>.internal.<environment-domain>`, the API's internal FQDN. Set
  the value shown for the API app in Container Apps; the web and API apps must be in the same
  environment. Production does not infer an API URL.
- `SITE_URL=https://<web-app-origin>`, the final public HTTPS origin used for metadata base,
  canonical URLs, sitemap, robots, and social metadata.

If you attach a custom domain, set `SITE_URL` to that HTTPS domain and update the API's
`CORS_ORIGIN` to the same web origin. Do not use `NEXT_PUBLIC_*` URL variables; the web container
uses only runtime server environment variables.

### Environment variable reference

**API secrets**

- `DB_PASSWORD`
- `JWT_SECRET`
- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`
- Optional for private GHCR packages: `GHCR_USERNAME` and `GHCR_READ_TOKEN` (registry pull
  credentials managed by Container Apps, not application variables).

**API plain values**

- `NODE_ENV`, `PORT`, `DB_SERVER`, `DB_PORT`, `DB_USER`, `DB_NAME`, `DB_ENCRYPT`,
  `DB_CONNECTION_TIMEOUT_MS`, `DB_RETRY_BUDGET_MS`, `CORS_ORIGIN`, `TRUST_PROXY`,
  `RATE_LIMIT_GLOBAL_PER_MIN`, `RATE_LIMIT_DEMO_LOGIN_PER_MIN`,
  `RATE_LIMIT_ADMIN_LOGIN_PER_MIN`, `RATE_LIMIT_PUBLIC_WRITE_PER_MIN`,
  `PUBLIC_WRITE_MAX_BYTES`, `JSON_BODY_LIMIT`

Rate-limit values, `PUBLIC_WRITE_MAX_BYTES`, and `JSON_BODY_LIMIT` must be positive integers or
positive size strings as appropriate. Defaults match local development: global 120/minute, both
login routes 10/minute, public writes 20/minute, a 4,096-byte public-write cap, and a `32kb` JSON
body limit. `DB_RETRY_BUDGET_MS` defaults to 75,000 milliseconds and accepts zero to disable
retries.

**Web secrets**

- None required by the web container. Authentication tokens are stored in HTTP-only cookies.
- Optional for private GHCR packages: `GHCR_USERNAME` and `GHCR_READ_TOKEN` as Container Apps
  registry credentials.

**Web plain values**

- `NODE_ENV`, `PORT`, `API_URL`, `SITE_URL`

`MSSQL_SA_PASSWORD` is only for the local Docker SQL Server and must not be added to either Azure
Container App.

## 6. Post-deployment checklist

- [ ] Confirm the API app has **Internal** ingress and the web app has **External** ingress.
- [ ] Confirm the API health probe at `/health` passes without requiring a database query.
- [ ] Confirm the web health probe at `/` passes and the public site is served over HTTPS.
- [ ] Open the public site and verify canonical metadata, sitemap, robots, and social metadata use
      the configured `SITE_URL`.
- [ ] Verify public content renders and the web server reaches the API using `API_URL`.
- [ ] Verify sign-in and demo access set HTTP-only, `SameSite=Lax` cookies with `Secure` enabled
      under production, including when TLS terminates at Azure ingress.
- [ ] Verify API database reads and writes work with `cpat_api`, not the database administrator.
- [ ] Verify a viewer/demo session cannot perform admin writes.
- [ ] Check SQL firewall rules, Container Apps egress configuration, GHCR visibility/pull access,
      environment variables, and secret references.
- [ ] Review Azure usage against the current free-tier grants and monitor for possible charges.
- [ ] Keep all stored and submitted records fictional. Do not enter real patient information.
