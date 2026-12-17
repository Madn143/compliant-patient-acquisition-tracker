FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY web/api/package.json web/api/package.json
COPY web/next/package.json web/next/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/api-client/package.json packages/api-client/package.json
RUN npm ci --workspace=@cpat/web --workspace=@cpat/shared --workspace=@cpat/api-client

COPY web/next web/next
COPY packages/shared packages/shared
COPY packages/api-client packages/api-client
ENV NEXT_TELEMETRY_DISABLED=1 \
    PATH=/app/web/next/node_modules/.bin:/app/node_modules/.bin:$PATH
RUN npm run build:packages && npm run build -w @cpat/web

FROM node:22-alpine AS runtime
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

COPY --from=build --chown=node:node /app/web/next/.next/standalone ./
COPY --from=build --chown=node:node /app/web/next/.next/static ./web/next/.next/static
USER node

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || '3000') + '/manifest.webmanifest').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "web/next/server.js"]
