# Combined web/API deployment

The production image packages Next.js from `web/next` and the Express TypeScript API from
`web/api`. Next.js serves port `3000`; Express binds only to `127.0.0.1:4000` inside the same
container. Azure SQL remains a separate database resource, with schema and synthetic seed scripts
under `db/`.

This runbook updates the existing Express environment's `cpat-web` app. It does not create Azure
resources, change ingress/firewall rules, or expose the API. Express supports rolling replacement
but not revision traffic splitting, so the web app restarts during the image update. Keep
`cpat-api` until the combined app is verified; then delete only `cpat-api`. Never delete the SQL
server or database as part of this rollout.

## Before deployment

1. Review Cost Management. Express and Azure SQL usage can exceed free grants; zero cost is not
   guaranteed. Keep the web app's current CPU/memory allocation during the initial update. If the
   combined processes exceed memory, stop and review cost before resizing.
2. The combined image must be pullable by Azure. For a public GHCR package, verify anonymous
   manifest access. Making the image package public does not make the API endpoint public. If the
   package remains private, configure GHCR pull credentials for `cpat-web` instead.
3. Add these secret names to `cpat-web` in **Azure Portal → cpat-web → Identity → Secrets**:
   `db-password`, `jwt-secret`, and `admin-password`. Re-enter the same values used by `cpat-api`
   from your own secure source. Do not print them or put them in source control. The app's secrets
   are separate; `cpat-web` currently has none until this step is completed.

The combined workflow builds on pushes to `main` that change `web/api/**`, `web/next/**`, shared
packages, or its Dockerfile. Deploy the immutable digest from the successful `Combined image`
workflow run, not `latest`.

## Capture rollback values

Use fish. These values are nonsecret and should be kept until verification finishes:

```fish
set -l RG cpat-rg
set -l WEB cpat-web
set -l API cpat-api
set -l OLD_IMAGE (az containerapp show -g $RG -n $WEB --query 'properties.template.containers[0].image' -o tsv)
set -l OLD_API_URL (az containerapp show -g $RG -n $WEB --query "properties.template.containers[0].env[?name=='API_URL'].value | [0]" -o tsv)
set -l WEB_FQDN (az containerapp show -g $RG -n $WEB --query 'properties.configuration.ingress.fqdn' -o tsv)
set -l WEB_URL "https://$WEB_FQDN"
```

Copy only the listed nonsecret settings from the existing API app. This query excludes the secret
variables and displays no secret values:

```fish
az containerapp show -g $RG -n $API --query "properties.template.containers[0].env[?name=='DB_SERVER' || name=='DB_PORT' || name=='DB_USER' || name=='DB_NAME' || name=='DB_ENCRYPT' || name=='DB_CONNECTION_TIMEOUT_MS' || name=='DB_RETRY_BUDGET_MS' || name=='ADMIN_USERNAME'].{name:name,value:value}" -o table
```

## Update the existing web app

Set `IMAGE` to the successful workflow's immutable GHCR digest and fill the nonsecret values from
the query above. The command leaves `cpat-web` ingress and resource sizing unchanged. The
supervisor passes database and auth settings only to Express; the Next.js process receives none of
those secrets and calls Express over loopback.

```fish
set -l IMAGE 'ghcr.io/madn143/cpat-combined@sha256:<workflow-digest>'
set -l DB_SERVER '<current DB_SERVER value>'
set -l DB_PORT '1433'
set -l DB_USER '<current DB_USER value>'
set -l DB_NAME '<current DB_NAME value>'
set -l DB_ENCRYPT 'true'
set -l DB_CONNECTION_TIMEOUT_MS '15000'
set -l DB_RETRY_BUDGET_MS '75000'
set -l ADMIN_USERNAME '<current ADMIN_USERNAME value>'

az containerapp update -g $RG -n $WEB --image $IMAGE --set-env-vars \
  NODE_ENV=production WEB_PORT=3000 API_URL=http://127.0.0.1:4000 \
  SITE_URL=$WEB_URL WEB_API_TIMEOUT_MS=25000 \
  DB_SERVER=$DB_SERVER DB_PORT=$DB_PORT DB_USER=$DB_USER \
  DB_PASSWORD=secretref:db-password DB_NAME=$DB_NAME DB_ENCRYPT=$DB_ENCRYPT \
  DB_CONNECTION_TIMEOUT_MS=$DB_CONNECTION_TIMEOUT_MS DB_RETRY_BUDGET_MS=$DB_RETRY_BUDGET_MS \
  JWT_SECRET=secretref:jwt-secret ADMIN_USERNAME=$ADMIN_USERNAME \
  ADMIN_PASSWORD=secretref:admin-password TRUST_PROXY=1 CORS_ORIGIN=$WEB_URL
```

## Verify before cleanup

The health check does not query SQL. A paused serverless database may take time to resume on the
first content request. Verify the web BFF can fetch actual demo rows before deleting `cpat-api`:

```fish
set -l BASE "https://$WEB_FQDN"
curl -sS -o /dev/null -w 'healthz HTTP %{http_code}\n' "$BASE/healthz"
curl -fsS "$BASE/api/backend/content/slugs" | jq 'length'
curl -sS -o /dev/null -w 'content HTTP %{http_code}\n' "$BASE/content"
curl -sS -o /dev/null -w 'demo login HTTP %{http_code}\n' \
  -X POST "$BASE/api/auth/demo" -H 'content-type: application/json' --data '{}'
```

Require HTTP 200 for health, content, and demo login, plus a nonzero slug count. Confirm the
content page displays synthetic demo content. If any check fails, do not delete `cpat-api`.

## Rollback and cleanup

If verification fails, restore the saved values in the same fish session. This returns to the
previous web image and its previous API URL; it does not imply API data is working:

```fish
az containerapp update -g $RG -n $WEB --image $OLD_IMAGE --set-env-vars API_URL=$OLD_API_URL
```

After successful verification, the user-authorized cleanup is to delete only the old API Container
App. Keep the web app and Azure SQL resources:

```fish
az containerapp delete -g $RG -n $API --yes
```
