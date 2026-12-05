# The Cozy Cup

[![CI](https://github.com/pranaynagam2006-ui/the-cozy-cup/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/pranaynagam2006-ui/the-cozy-cup/actions/workflows/ci.yml)

The Cozy Cup is a learning project for a 3D-led cafe experience with a Next.js
storefront and a separate NestJS commerce API. A repeatable content seed adds
fictional cafe details and a sample menu so the local site can be explored.
These examples are not real business information, recipes, allergen guidance,
or prices.

This repository is an implementation in progress, not a production-ready
deployment. Payment and media integrations require owner accounts and
credentials; PostgreSQL, payment-provider webhooks, object storage, production
hosting, and device-level performance have not been verified here.

## Stack

- Next.js 15, React 19, TypeScript, Tailwind CSS
- NestJS REST API, Prisma, PostgreSQL
- Three.js, React Three Fiber, Drei, GSAP/ScrollTrigger, Zustand
- Razorpay integration code (sandbox in development; live credentials required
  for production)
- S3-compatible media upload support (requires owner-configured storage)

The web app remains at the repository root to preserve existing source files.
The API is in `apps/api`; this is a single web app, a single API, and one
PostgreSQL database, not a microservices deployment.

## Local setup

### Requirements

- Node.js `^20.19.0`, `^22.12.0`, or `>=24.0.0`
- npm 10+
- PostgreSQL 16+ (or Docker Compose)

### Clone the repository

```bash
git clone https://github.com/pranaynagam2006-ui/the-cozy-cup.git
cd the-cozy-cup
```

### Configure environment

Do not overwrite an existing `.env`. If there is no `.env`, copy the template:

```bash
cp .env.example .env
```

Set `DATABASE_URL` to a PostgreSQL connection string, then configure the
matching database credentials in `.env`. Leave Razorpay and S3 values empty
until you configure sandbox/provider accounts. Never commit `.env`, `.env.local`,
or production secrets.

Cafe content is stored separately in [`data/cafe-content.json`](./data/cafe-content.json).
Edit this JSON file to adjust the fictional profile, opening hours, categories,
menu, seating zones, sample prices, and coupon. All price values ending in
`Paise` use INR minor units.

### Start with a local PostgreSQL service

```bash
npm install
npm run db:generate
npm run db:migrate:dev
npm run db:seed-cafe-content
npm run db:seed-owner
npm run api:dev
```

In another terminal:

```bash
npm run dev
```

Open `http://localhost:3000`. The NestJS API listens on port 4000; the Next.js
same-origin `/api/*` proxy uses `API_ORIGIN` (defaults to
`http://127.0.0.1:4000` in local development). The owner account is created
only from the explicit `BOOTSTRAP_OWNER_EMAIL`, `BOOTSTRAP_OWNER_NAME`, and
`BOOTSTRAP_OWNER_PASSWORD` values in `.env`; passwords must be at least 14
characters. Remove the bootstrap password from the environment after creating
the account.

`npm run db:seed-cafe-content` loads `data/cafe-content.json` and creates or
updates its categories, products, add-ons, seating zones, business settings,
and `LEARN10`
sample coupon. It is repeatable, but it overwrites the matching sample records
and listed business settings. It refuses to run when `NODE_ENV=production`.
Run it only against a learning/development database.

Health checks:

- `GET http://localhost:4000/api/health/live`
- `GET http://localhost:4000/api/health/ready` (also verifies database access)

### Start with Docker Compose

Set a unique local `POSTGRES_PASSWORD` in `.env`, then run:

```bash
docker compose -f infra/docker-compose.yml up --build -d
docker compose -f infra/docker-compose.yml exec api npx prisma migrate deploy
docker compose -f infra/docker-compose.yml exec api node apps/api/dist/src/seed-owner.js
```

The web app is at `http://localhost:3000`. Database and API ports bind to
loopback for local access. Docker Compose does not create an owner account or
apply migrations automatically. The Compose database URL embeds
`POSTGRES_PASSWORD`; URL-encode reserved characters in that password. Remove
bootstrap credentials and restart the API after owner creation.

## Implemented workflows

- Public catalog and business information are read from the API/database;
  empty or unavailable data is shown as an explicit state. The seeded sample
  content is fictional and must be verified before operating a real cafe.
- Reservation requests use configured seating zones, cafe time zone, opening
  hours, and transactional capacity checks. They remain pending until staff
  confirm them.
- Order checkout sends item, variant, and add-on identifiers only. The API
  recomputes price, tax, discounts, delivery, availability, and payment order.
- Browser payment success is not trusted. An order is marked placed only after
  the API verifies the Razorpay webhook signature, amount, and currency.
- Staff sign-in uses an HTTP-only session cookie and CSRF token. Staff
  permissions are checked in the API; the dashboard reflects the effective
  server-side role permissions.
- Owner/manager workflows cover menu/catalog, business settings, coupons,
  staff, media, reservations, and analytics. Baristas and front-of-house staff
  receive narrower roles.
- The site includes 3D scenes with lazy model loading, reduced-motion handling,
  off-screen pausing, restrained reduced-motion-safe scroll reveals, a static
  no-WebGL state, and accessible 2D task flows. The cafe environment is an
  illustrative licensed model, not the actual Cozy Cup premises.

## Configuration still required

- Confirm country, currency, legal/business details, tax, address, contacts,
  opening hours, reservation capacity and duration, and delivery policy.
- Populate menu items, ingredients/allergens, variants, add-ons, prices,
  availability, owner-approved photos, and product GLB assignments.
- Configure and verify PostgreSQL, Razorpay sandbox/live account and webhook,
  and S3-compatible storage/CDN before using those flows.
- Confirm asset commercial rights and visual suitability; the airport cafe
  model is not a Cozy Cup digital twin.
- Set up production hosting, HTTPS, secrets, backups, monitoring, restore and
  rollback procedures, accessibility review, and mobile performance testing.

See [`docs/project-audit.md`](./docs/project-audit.md),
[`docs/architecture.md`](./docs/architecture.md),
[`docs/development-roadmap.md`](./docs/development-roadmap.md), and
[`docs/3d-asset-inventory.md`](./docs/3d-asset-inventory.md).

## Validation commands

```bash
npm run lint
npm run typecheck
npm test
npx prisma validate
npm run api:build
npm run build
```

These checks do not replace database, provider webhook, S3, browser, security,
accessibility, device-performance, or production deployment verification.

## License and asset provenance

This repository does not currently include a project-wide open-source license;
do not assume permission to reuse or redistribute its contents. Third-party
asset attribution and licensing notes are kept beside the source assets.
Commercial rights for the generated product models still need confirmation.
See [`docs/3d-asset-inventory.md`](./docs/3d-asset-inventory.md).
