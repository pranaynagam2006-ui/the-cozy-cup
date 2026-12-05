# Deployment Runbook

**Status:** Local development guidance only. Production infrastructure, domain,
provider accounts, secrets, and operational procedures are not configured or
verified.

## Local services

The root Next.js app proxies `/api/*` to the NestJS service using `API_ORIGIN`.
The API connects to PostgreSQL using `DATABASE_URL`. Do not add credentials or
business details to source control.

If `.env` does not already exist, copy [`.env.example`](../.env.example) and
fill the required values privately. Do not overwrite an existing environment
file. For local services:

```bash
npm install
npm run db:generate
npm run db:migrate:dev
npm run db:seed-owner
npm run api:dev
```

In another terminal:

```bash
npm run dev
```

Check `GET /api/health/live` and `GET /api/health/ready` on port 4000, then
visit `http://localhost:3000`. Configure all owner bootstrap values explicitly;
remove the bootstrap password after the owner account is created.

### Docker Compose

Set a unique local `POSTGRES_PASSWORD` in `.env`. Then:

```bash
docker compose -f infra/docker-compose.yml up --build -d
docker compose -f infra/docker-compose.yml exec api npx prisma migrate deploy
docker compose -f infra/docker-compose.yml exec api node apps/api/dist/src/seed-owner.js
```

The Compose file binds ports to loopback, starts PostgreSQL, the API, and the
web app, and does not apply schema migrations or create an owner account
automatically. Validate the health checks and logs before testing workflows.

## Before any production deployment

Do not deploy until the owner has supplied and confirmed:

- Legal/business identity, operating country/currency, tax settings, address,
  opening hours, contact details, menu and pricing, policies, and brand assets.
- Production PostgreSQL, storage/CDN, payment-provider accounts, settlement
  details, and notification choices where needed.
- Commercial rights for all runtime models, photos, fonts, and other media.
- A production domain, hosting provider, region, operational contacts, and
  incident/recovery owners.

Then complete and record:

1. Review the current schema and migration against a clean staging database.
2. Run lint, typecheck, unit/API tests, production build, and browser E2E tests.
3. Configure HTTPS, least-privilege secrets, database access controls, backups,
   alerting, log redaction, and rollback/restore procedures.
4. Verify sandbox payment creation, valid and invalid webhook signatures,
   duplicate/out-of-order webhook handling, refunds, and reconciliation.
5. Verify staff roles/overrides, CSRF, reservation capacity under concurrency,
   checkout repricing, no-WebGL fallback, reduced motion, accessibility, and
   responsive use on target devices.
6. Conduct a backup restore and rollback drill before a limited production
   rollout.
7. Obtain explicit owner go-live confirmation after reviewing the evidence.

Never use an unverified browser redirect as proof of payment. Never conduct a
real charge or publish a customer-facing location/menu claim as a test.

## Recovery

- For an application release, redeploy the last known-good immutable image or
  hosting deployment; do not edit production containers manually.
- For a database migration, follow its reviewed forward-fix or restore plan.
  Do not drop or reset a production database to recover an application.
- After rollback, verify health endpoints, payment/order state reconciliation,
  reservation records, and audit history.

The production runbook is incomplete until hosting-specific backup, restore,
secret rotation, monitoring, payment reconciliation, and escalation steps are
written and rehearsed.
