# Project: Compliant Patient Acquisition Tracker

## What this is

A prototype that helps healthcare startups see which trust-based content (doctor articles, webinars, posts) brings patients, stores consent, and blocks risky content from being published. FAKE DATA ONLY. Not approved for real patient data.

## Stack (do not change)

- Database: SQL Server (T-SQL). NOT MongoDB.
- API: Node.js + Express + TypeScript (`mssql`, `zod`)
- Web: Next.js + TypeScript
- Mobile: Expo React Native + TypeScript (LATER, not in week 1)
- Monorepo with npm workspaces

## Structure

/apps/api, /apps/web, /apps/mobile
/packages/shared (types + zod schemas), /packages/api-client
/db (01_schema.sql, 02_procedures.sql, 03_views_functions_triggers.sql, 04_seed.sql)
Web and mobile never import from each other, only from /packages.

## Database rules

Tables: Content, Visitors, Leads, Bookings, ComplianceChecks, AuditLog.
Business rules live in SQL Server, not only in the API:

- sp_CaptureLead (rejects if no consent), sp_PublishContent (rejects if a compliance check failed or none exist), sp_RecordBooking, sp_LogVisit
- View vw_ContentFunnel, function fn_CostPerBooking, audit trigger on consent changes
- All procedures use TRANSACTION + TRY/CATCH and THROW clear errors.
  The API calls stored procedures with parameterised inputs only. Never build SQL from strings.

## Hard rules (IMPORTANT)

1. SCOPE: build ONLY what the current task asks. No extra features, pages, or refactors.
2. Do not add login, payments, email, analytics services, or any paid or third-party service.
3. Ask me before adding any new dependency, and explain why in one line.
4. Do not edit files outside the task. Keep changes small and reviewable.
5. Zero cost: only free and open-source tools.
6. Never commit secrets. Use .env and keep .env.example updated.
7. TypeScript strict mode. Validate all API input with zod.
8. After finishing, list: files changed, how to run/test it, and what you did NOT do.
9. If something is unclear, state your assumption in one line and continue. Do not stop to ask unless blocked.

## Current phase

Week 1: db, api, shared packages, web. Mobile is OUT OF SCOPE until I say so.
