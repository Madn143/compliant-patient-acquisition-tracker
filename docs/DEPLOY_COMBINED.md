# Combined web and API deployment (prepared, not executed)

This image runs Next.js on port `3000` and Express on `127.0.0.1:4000` in one container. The web
child talks to the API over loopback. The API alone receives SQL and authentication secrets. All
records remain synthetic and the database remains Azure SQL Server.

## Important environment limitation

The existing Container Apps environment is Express. Express currently uses single-revision
deployment and does not support revision traffic splitting. The staged rollout below requires a
Standard/workload-profiles environment. Do not run these commands against the existing Express
environment. A Standard migration, its URL changes, secret re-entry, downtime, and possible cost
require a separate decision. The old API app and SQL database remain untouched in this plan.

Azure Container Apps free grants do not guarantee zero cost. Check the subscription balance,
Container Apps usage, SQL usage, and any network/registry charges immediately before rollout.
This plan temporarily runs both the old web revision and a new revision at `0.5` vCPU and `1.0` GiB;
confirm the resulting cost is acceptable first.

## Snapshot and billing review

Use fish. Set the resource names locally; these placeholders are not secret values:

```fish
set -l RG <resource-group>
set -l WEB <web-app-name>
set -l API <api-app-name>
set -l ENVIRONMENT <container-apps-environment>

az containerapp env show -g $RG -n $ENVIRONMENT --query '{name:name,location:location,mode:properties.environmentMode}' -o yaml
az containerapp show -g $RG -n $WEB --query '{image:properties.template.containers[0].image,cpu:properties.template.containers[0].resources.cpu,memory:properties.template.containers[0].resources.memory,ingress:properties.configuration.ingress.fqdn,envNames:properties.template.containers[0].env[].name,secretRefs:properties.template.containers[0].env[?secretRef!=null].secretRef}' -o yaml
az containerapp show -g $RG -n $API --query '{image:properties.template.containers[0].image,cpu:properties.template.containers[0].resources.cpu,memory:properties.template.containers[0].resources.memory,ingress:properties.configuration.ingress.fqdn,envNames:properties.template.containers[0].env[].name,secretRefs:properties.template.containers[0].env[?secretRef!=null].secretRef}' -o yaml
az containerapp secret list -g $RG -n $WEB --query '[].name' -o table
az containerapp secret list -g $RG -n $API --query '[].name' -o table
az containerapp revision list -g $RG -n $WEB --query '[].{name:name,active:properties.active,health:properties.healthState,replicas:properties.replicas}' -o table
```

The queries intentionally show environment-variable and secret **names/references only**. Review
the current Azure pricing and Cost Analysis in the portal and verify the remaining student credit
and monthly grants. Stop if the temporary overlap or continuing usage could violate the zero-cost
budget.

## Build and stage a revision

After reviewing the Standard migration separately, use its web app and resource group names below.
The combined workflow publishes a commit-SHA tag and `latest` to GHCR. Deploy the immutable digest
from the successful workflow, not a mutable tag.

```fish
set -l RG <resource-group>
set -l WEB <web-app-name>
set -l OLD_REVISION <current-web-revision>
set -l IMAGE ghcr.io/<owner>/cpat-combined@sha256:<workflow-image-digest>

# Keep the old revision at 100% before creating the new revision.
az containerapp revision set-mode -g $RG -n $WEB --mode multiple
az containerapp ingress traffic set -g $RG -n $WEB --revision-weight "$OLD_REVISION=100"

# These secret names belong to the combined container app. Read values without echoing them.
read -s -P 'Azure SQL API-user password: ' DB_PASSWORD
read -s -P 'JWT signing secret: ' JWT_SECRET
read -s -P 'Administrator password: ' ADMIN_PASSWORD
az containerapp secret set -g $RG -n $WEB --secrets db-password="$DB_PASSWORD" jwt-secret="$JWT_SECRET" admin-password="$ADMIN_PASSWORD"
set -e DB_PASSWORD JWT_SECRET ADMIN_PASSWORD

# ADMIN_USERNAME is a plain environment setting; do not put its value in source control.
az containerapp update -g $RG -n $WEB --image $IMAGE --cpu 0.5 --memory 1.0Gi --min-replicas 0 --max-replicas 1 --revision-suffix combined --set-env-vars NODE_ENV=production WEB_PORT=3000 API_URL=http://127.0.0.1:4000 SITE_URL=https://<web-origin> WEB_API_TIMEOUT_MS=25000 DB_SERVER=<azure-sql-host> DB_PORT=1433 DB_USER=cpat_api DB_PASSWORD=secretref:db-password DB_NAME=<database-name> DB_ENCRYPT=true DB_CONNECTION_TIMEOUT_MS=15000 DB_RETRY_BUDGET_MS=75000 JWT_SECRET=secretref:jwt-secret ADMIN_USERNAME=<admin-username> ADMIN_PASSWORD=secretref:admin-password TRUST_PROXY=1 CORS_ORIGIN=https://<web-origin>
```

Do not add build arguments or image `ENV` entries for secrets. The supervisor passes only its
whitelisted API variables to Express; the Next.js child receives no `DB_*`, `JWT_SECRET`, or
`ADMIN_*` variable. The container's health check uses `/healthz` and never calls the API or SQL.

After the revision is healthy, inspect its revision name and FQDN without moving traffic:

```fish
az containerapp revision list -g $RG -n $WEB --query '[].{name:name,active:properties.active,health:properties.healthState,replicas:properties.replicas}' -o table
set -l NEW_REVISION <new-combined-revision>
az containerapp revision show -g $RG -n $WEB --revision $NEW_REVISION --query '{fqdn:properties.fqdn,health:properties.healthState}' -o yaml
set -l REV_URL https://<revision-fqdn>

# Print status codes, and counts for expected content markers; do not dump full responses.
for path in /healthz /content /content/seasonal-flu-prevention /sitemap.xml /robots.txt
    echo $path
    curl -sS --max-time 30 -o /dev/null -w 'HTTP %{http_code}\n' "$REV_URL$path"
end
curl -sS --max-time 30 "$REV_URL/content" | grep -oF 'Seasonal flu: prevention and when to see a doctor' | wc -l
curl -sS --max-time 30 "$REV_URL/sitemap.xml" | grep -oF '/content/seasonal-flu-prevention' | wc -l
curl -sS --max-time 30 "$REV_URL/robots.txt" | grep -cF 'Disallow: /admin'
```

Test the revision-specific FQDN before shifting traffic: `/healthz`, public content, the sample
article, sitemap, and robots must return 200 and each marker count must be at least one. `/healthz`
must return 200 without SQL. Confirm the API `/health` and `/content/slugs` inside the container
using its logs/console; `/content/slugs` must return at least 11 slugs. Auth, write-authorization,
and offline-preview checks must also pass. Never enter real patient information. If a check fails,
keep the old revision at 100% and stop.

## Traffic shift and rollback

Only after verification, shift traffic in stages and monitor the browser, logs, API SQL connection,
and cost usage:

```fish
az containerapp ingress traffic set -g $RG -n $WEB --revision-weight "$OLD_REVISION=90" "$NEW_REVISION=10"
az containerapp ingress traffic set -g $RG -n $WEB --revision-weight "$OLD_REVISION=0" "$NEW_REVISION=100"
```

Rollback by returning traffic to the previous web revision. Leave the existing standalone API app
and Azure SQL database unchanged:

```fish
az containerapp ingress traffic set -g $RG -n $WEB --revision-weight "$OLD_REVISION=100" "$NEW_REVISION=0"
```

Keep the old revision available throughout the rollback window. Remove old revisions only after
the new revision is stable, costs have been reviewed, and cleanup is approved. Do not delete the
API app, SQL server, or database as part of this rollout.
