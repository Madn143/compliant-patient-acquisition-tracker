# Azure deployment

The production topology is one Azure Container App, `cpat-web`, running Next.js and the Express
TypeScript API in one image. Azure SQL remains a separate database resource. The API listens only
on container loopback; the web app's existing external ingress serves port `3000`. Do not create a
second production API app or expose port `4000`.

For the release steps, GHCR package access, required app secrets, verification, rollback, and the
authorized post-verification removal of the old API app, see
[Combined web/API deployment](DEPLOY_COMBINED.md).

## Database files

The `db/` folder contains Azure SQL Server/T-SQL schema, procedures, views, and synthetic demo seed
data. Keep Azure SQL separate from the web/API container. Do not recreate or delete the existing
database as part of a web deployment. `db/00_create_database.sql` is for local SQL Server setup;
the Azure SQL scripts are `01_schema.sql`, `02_procedures.sql`, `03_views_functions_triggers.sql`,
and `04_seed.sql`.

The API uses the restricted `cpat_api` SQL user and stored procedures. Never configure it with the
SQL administrator account, and never put database credentials in source control or the image. Use
synthetic demo records only; do not enter real patient information.

## Cost and network constraints

The existing Express environment supports a single-revision replacement, not traffic splitting.
The deployment guide therefore uses the existing web app and retains the previous image for
rollback. Do not change ingress or firewall rules for this release. Review Cost Management before
deployment: free grants and student credits do not guarantee zero charges.
