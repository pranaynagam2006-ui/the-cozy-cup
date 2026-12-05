# Development Roadmap — Phases 1–8

The user authorized proceeding across the project phases. This roadmap records current implementation state and the remaining work; authorization is not evidence that external services, owner data or launch readiness have been verified.

## Phase status

| Phase | Objective | Current status |
|---|---|---|
| 1 | Foundation, API, database schema, local environment, CI and health checks | Implemented locally. Prisma validation and API build pass; PostgreSQL migration application, Docker start and readiness endpoint remain unverified. |
| 2 | Responsive customer storefront and staff sign-in | Implemented with API-backed/placeholder states. Actual cafe content and owner design review remain outstanding. |
| 3 | Immersive 3D and motion | Interactive R3F models, optional illustrative cafe environment, reduced-motion handling, off-screen pausing, loading/fallback states and GSAP/ScrollTrigger reveals are implemented. Final environment browser review, mobile-device profiling and no-WebGL QA remain. |
| 4 | Authentication, RBAC and business management | Session auth, CSRF, staff roles/permissions, catalog/price/availability, variants/add-ons, media, reservations/zones, settings, coupons and analytics endpoints/UI are implemented. Verify against a live database and test role matrix end-to-end. |
| 5 | Commerce, payment and reservations | Server-authoritative order pricing, Razorpay order/webhook code, tracking, coupon handling and capacity-protected reservation workflows are implemented. No real account, payment, storage or notification provider was exercised. |
| 6 | QA and hardening | Unit tests and local build/type/lint checks exist. Dependency audit, API/browser E2E, full security/accessibility review, Lighthouse and target-device tests remain. |
| 7 | Production deployment | Docker/CI/runbook scaffolding exists; no deployed environment, HTTPS, domain, managed database/storage, backups, restore drill, monitoring or release verification exists. |
| 8 | Handover | Not complete. Admin training, final runbooks, reconciliation exercises and owner acceptance depend on owner configuration and validated deployment. |

## Phase 1 — Foundation

- [x] Keep existing root-level Next.js source and add the NestJS REST API in `apps/api`.
- [x] Establish TypeScript checks, ESLint, Prisma/PostgreSQL schema and initial migration.
- [x] Add health endpoints, Docker Compose/API image and CI checks.
- [x] Add environment templates without committing real provider credentials.
- [ ] Run with a supported Node version and local PostgreSQL; apply migrations and verify liveness/readiness.
- [ ] Start Docker Compose in a Docker-enabled environment and check clean database bootstrap.
- [ ] Resolve remaining production-tree dependency advisories without untested forced upgrades.

## Phase 2 — Storefront

- [x] Build responsive home, menu, story, reservations, visit, tracking and admin sign-in routes.
- [x] Add explicit loading, empty, error, and unconfigured business-data states.
- [x] Keep customer pricing/orders/reservations connected to the API rather than placeholder-success state.
- [ ] Replace placeholders with owner-approved visual identity, menu, location, hours and media.
- [ ] Complete keyboard, screen-reader, mobile navigation and accessibility review.

## Phase 3 — 3D and motion

- [x] Integrate the cup, bag and pastry runtime GLBs into a selectable interactive viewer.
- [x] Add the Airport Cafe environment as a clearly labeled illustrative scene, not a purported Cozy Cup interior.
- [x] Lazy-load models; pause when off-screen; respect reduced motion; provide loading/error/no-WebGL alternatives.
- [x] Add restrained GSAP/ScrollTrigger section reveals without scroll hijacking.
- [ ] Confirm rights for procedural models and final environment attribution.
- [ ] Test loading failures, no WebGL, slow network, mobile performance and real model/photo fit on target devices.
- [ ] Replace the illustrative environment and product models with owner-approved assets where appropriate.

## Phase 4 — Auth, RBAC and management

- [x] Add server-side staff sessions, CSRF checks, permission guards, throttling and session revocation.
- [x] Support owner, manager, barista and front-of-house permission levels.
- [x] Add API-backed catalog/category/variant/add-on editing, availability, coupon, settings, staff, zone, media and analytics workflows.
- [x] Audit sensitive write operations.
- [ ] Run positive and negative role tests against a configured API/database; review owner-managed permission overrides.
- [ ] Exercise staff recovery, account deactivation and audit-log access policies.

## Phase 5 — Commerce, payment and reservations

- [x] Reprice catalog, active variants and add-ons server-side; compute tax, discount and delivery server-side.
- [x] Create persisted orders and Razorpay orders, process signed/idempotent webhooks, and expose token-protected order tracking.
- [x] Validate owner-configured delivery postal codes and keep reservations pending until staff confirmation.
- [x] Protect seating-zone capacity with a serializable transaction/advisory lock and overlap checks.
- [ ] Configure and exercise Razorpay sandbox credentials/webhook; verify failed/retried/duplicate events and reconciliation.
- [ ] Confirm merchant country, currency, settlement bank and refund/cancellation policies before live mode.
- [ ] Configure S3-compatible media and test signed uploads, content checks, access policy and CDN behavior.
- [ ] Add owner-chosen notifications only after provider selection and consent/policy review.

## Phase 6 — QA and hardening

- [x] Add focused unit tests for role permissions, order transitions, password hashing, reservation capacity/time settings, inactive variants, delivery configuration and media ownership.
- [x] Run lint, type checks, API tests, Prisma validation and local web/API builds.
- [ ] Review and remediate npm audit advisories; repeat audit after dependency changes.
- [ ] Add database-backed API tests and Playwright customer/admin E2E tests, including payment failure and reservation concurrency.
- [ ] Test CSRF, session revocation, unauthorized role paths, webhook signatures/idempotency and PII logging.
- [ ] Complete accessibility and no-WebGL/reduced-motion tests.
- [ ] Run Lighthouse and manual desktop, mid-range Android, iPhone and slow-network checks; record actual LCP/INP/CLS.

## Phase 7 — Deployment

- [ ] Select hosting, domain/DNS, region, database, storage/CDN and monitoring.
- [ ] Configure HTTPS, least-privilege secrets, CI/CD and staged migrations/rollback.
- [ ] Verify database backups and perform a restore drill.
- [ ] Deploy staging, run database/API/browser smoke tests and configure verified payment webhooks.
- [ ] Request production go-live only after unresolved risks and owner data are cleared.

## Phase 8 — Handover

- [ ] Train owner and staff on role-appropriate admin workflows.
- [ ] Deliver admin guide, deployment runbook, backup/restore and payment reconciliation/refund procedures.
- [ ] Confirm ownership of code, cloud/provider accounts, asset rights and recovery contacts.
- [ ] Obtain operational acceptance after the owner completes practical exercises.

## Current release gate

The application is a working local implementation, **not production-ready**. Do not deploy or enable live payment until the runtime is supported, database/provider/storage paths are verified, production dependency advisories are addressed, owner facts and legal/policy content are supplied, and E2E/security/accessibility/performance checks are complete. See [`project-audit.md`](./project-audit.md) for verified results and open risks.
