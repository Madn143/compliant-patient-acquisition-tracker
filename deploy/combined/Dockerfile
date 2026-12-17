FROM node:22-alpine AS api-build
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/api-client/package.json packages/api-client/package.json
RUN npm ci --workspace=@cpat/api --workspace=@cpat/shared

COPY apps/api apps/api
COPY packages/shared packages/shared
RUN npm run build -w @cpat/shared && npm run build -w @cpat/api

FROM node:22-alpine AS web-build
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/api-client/package.json packages/api-client/package.json
RUN npm ci --workspace=@cpat/web --workspace=@cpat/shared --workspace=@cpat/api-client

COPY apps/web apps/web
COPY packages/shared packages/shared
COPY packages/api-client packages/api-client
ENV NEXT_TELEMETRY_DISABLED=1 \
    PATH=/app/apps/web/node_modules/.bin:/app/node_modules/.bin:$PATH
ENV API_URL=http://127.0.0.1:4000
RUN npm run build:packages && npm run build -w @cpat/web

FROM node:22-alpine AS runtime
ENV NODE_ENV=production \
    WEB_PORT=3000
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/api-client/package.json packages/api-client/package.json
RUN npm ci --omit=dev --workspace=@cpat/api --workspace=@cpat/shared

COPY --from=api-build --chown=node:node /app/apps/api/dist ./apps/api/dist
COPY --from=api-build --chown=node:node /app/packages/shared/dist ./packages/shared/dist
COPY --from=web-build --chown=node:node /app/apps/web/.next/standalone /opt/web
COPY --from=web-build --chown=node:node /app/apps/web/.next/static /opt/web/apps/web/.next/static
COPY --chown=node:node deploy/combined/supervisor.mjs ./deploy/combined/supervisor.mjs

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.WEB_PORT || '3000') + '/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "deploy/combined/supervisor.mjs"]
