# Project Structure

```text
.
├── apps/
│   └── mobile/
│       ├── app/
│       │   ├── content/
│       │   ├── _layout.tsx
│       │   ├── audit.tsx
│       │   ├── bookings.tsx
│       │   ├── index.tsx
│       │   └── lead.tsx
│       ├── src/
│       │   ├── client.ts
│       │   └── ui.tsx
│       ├── app.json
│       ├── babel.config.js
│       ├── .env.example
│       ├── package.json
│       └── tsconfig.json
├── web/
│   ├── api/
│   │   ├── src/
│   │   │   ├── app.test.ts
│   │   │   ├── app.ts
│   │   │   ├── db.ts
│   │   │   └── index.ts
│   │   ├── Dockerfile
│   │   ├── jest.config.cjs
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── next/
│       ├── app/
│       ├── components/
│       ├── lib/
│       ├── .env.example
│       ├── next-env.d.ts
│       ├── package.json
│       └── tsconfig.json
├── db/
│   ├── 01_schema.sql
│   ├── 02_procedures.sql
│   ├── 03_views_functions_triggers.sql
│   └── 04_seed.sql
├── packages/
│   ├── api-client/
│   │   ├── src/index.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── shared/
│       ├── src/index.ts
│       ├── package.json
│       └── tsconfig.json
├── .env.example
├── .eslintrc.cjs
├── .gitignore
├── .prettierrc.json
├── .github/
│   ├── AGENTS.md
│   └── copilot-instructions.md
├── docker-compose.yml
├── package-lock.json
├── package.json
├── PROJECT_STRUCTURE.md
├── tsconfig.json
└── README.md
```

## What goes where

- `web/api` — Express and TypeScript API; database operations are made through Azure SQL Server stored procedures.
- `web/next` — Next.js App Router application for public published-content pages and admin pages. The combined deployment packages this app and `web/api` into one Azure Container App image; Express listens on container loopback and is not exposed through ingress.
- `apps/mobile` — Native-only Expo application for iOS and Android. `src/client.ts` creates the shared API client using the Expo public API URL; request methods come from `@cpat/api-client`.
- `packages/shared` — Shared TypeScript types, Zod schemas, constants, and package builds used across the applications.
- `packages/api-client` — Typed plain-`fetch` API client created with `createClient(baseUrl)` and shared workspace contracts.
- `db` — Azure SQL Server schema, procedures, views/functions/triggers, and synthetic seed data. The SQL database remains a separate Azure resource. Apply scripts in numeric order.
- Root configuration — npm workspaces, Docker Compose, lint/format settings, and project documentation.

Local `.env` files, `node_modules`, and generated build output (`dist`, `.next`, `.expo`) are omitted from this tree. Package builds generate their `dist` output. `.env.local` is ignored as well.
