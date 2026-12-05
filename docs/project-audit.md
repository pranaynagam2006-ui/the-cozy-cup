# Project Audit and Verification

**Audit date:** 2026-12-03  
**Project state:** Functional local implementation in progress; not production-ready.  
**Primary specification:** [`immersive_3d_cafe_website_blueprint.html`](../immersive_3d_cafe_website_blueprint.html)

## Executive summary

The project now has a 3D-led Next.js storefront, a NestJS REST API, Prisma/PostgreSQL models, role-based staff operations, API-backed menu and reservations, server-priced orders, Razorpay payment/webhook code, S3-compatible media upload support, local Docker configuration, and automated checks. The web application remains at the repository root to preserve existing files; the API is in `apps/api`.

The homepage has an interactive model viewer for the cup, bag, pastry, and an optional cafe environment. The environment is a licensed **Airport Cafe** model, clearly labeled as illustrative and not as The Cozy Cup's real premises. Actual menu, prices, hours, address, contact details, photography, and business policies remain unconfigured placeholders.

The user authorized proceeding with the project and approvals. This authorizes implementation choices; it does not supply real merchant eligibility, credentials, cafe facts, asset ownership for the procedural models, or production infrastructure.

## What was inspected

- Read the primary blueprint, source tree, configuration, Prisma schema/migration, API modules, UI flows, test suite, documentation, and all inventoried 3D assets.
- Checked the generated product models and cafe environment, source/license duplication, runtime derivatives, and generated R3F components.
- Reviewed order pricing, payment webhook processing, reservation capacity and zone operations, staff permissions, session/CSRF handling, API proxying, and media upload ownership.
- Did not print or edit `.env` or `.env.local`; build/Prisma commands may load those files internally. No credentials were copied into source.
- No downloaded or source 3D asset was overwritten or deleted.
- Git reports the repository files as untracked. No commit, clean baseline, or remote history was established.

## Implemented and verified behavior

| Area | Current implementation |
|---|---|
| Storefront | Next.js routes for home, menu, story, reservations, visit, order tracking, admin sign-in and dashboard. Public catalog and business details are API-backed; missing services/data produce explicit states rather than fabricated records. |
| 3D experience | Lazily loaded R3F viewer with selectable models, reduced-motion handling, off-screen pausing, loading/error treatments, and usable non-WebGL page content. The cafe environment is labeled illustrative, not a Cozy Cup digital twin. Product customizer supports server-configured GLB models, variants and add-ons. |
| API / data | NestJS REST API, PostgreSQL/Prisma schema and initial migration, validation, health endpoints, and local setup/deployment configuration. Database migration application and API readiness against a live database were not verified. |
| Staff access | Server-side sessions, HTTP-only cookies, CSRF token validation, deny-by-default permission guards, and owner/manager/barista/front-of-house roles. The dashboard hides unavailable actions; the API is authoritative. |
| Catalog | API-backed categories/products; staff can manage availability, prices, variants, add-ons, model/photo URLs, and publication. Catalog changes are audited. |
| Reservations | Owner-configured timezone, opening hours, duration and seating zones; capacity checks are transactional and use a PostgreSQL advisory lock. Requests remain pending until staff confirms them. |
| Orders/payments | Server re-fetches current prices, active variants, add-ons, taxes, discounts, delivery settings and postal-code eligibility. Razorpay order creation, sandbox/live key-prefix checks, tracking tokens, signature verification, payment state changes and webhook idempotency are implemented. No real payment was made. |
| Media | S3-compatible short-lived upload URLs, file-size/content-signature checks, staff ownership check on completion, and audited media records. No storage account was configured or exercised. |
| Operations | Docker Compose, API image, CI workflow, README and deployment runbook exist. Docker is unavailable in this environment; no container/deployment run was completed. |

### Findings addressed during this review

- Checkout originally trusted a selected variant even after staff deactivated it. Order pricing now accepts only active variants; a focused regression test covers this.
- Media upload completion now verifies the signed upload belongs to the requesting staff member; a focused regression test covers cross-staff completion.
- Delivery cannot be enabled through settings without an allowlist; focused tests cover absent and empty postal-code lists.
- Product category/create controls were visible to staff who had availability-only access. Catalog management is now gated by its catalog permission; stock changes use the separate availability permission.
- Catalog management now includes category ordering/rename, variant price/activation, and add-on price/availability/assignment controls.

## Verification results

| Check | Result |
|---|---|
| `npm run lint` | Passed in final sequential validation. |
| `npm run typecheck` | Passed in final sequential validation for web and API. |
| `npm test` | 8 test files, 16 tests passed. Currency validation rejects `ZZZ`; the suite also covers permissions, order-state transitions, reservation capacity, delivery settings, inactive variants, and media ownership. |
| `npm run api:build` | Passed in final sequential validation. |
| `npx prisma validate` | Passed against the current schema; this is schema validation only, not a migration application. |
| `npm run build` | Passed in final sequential validation with Next.js 15.5.29; routes were generated successfully. |
| Browser route smoke | Local production server returned HTTP 200 for `/`, `/menu`, `/reservations`, `/story`, `/visit`, `/admin`, and `/admin/login`. With the API unavailable, API-backed views return explicit unavailable/configuration states; API requests log expected HTTP 503s. |
| Browser 3D and responsive smoke | Homepage rendered one non-zero-size WebGL canvas (681×558 CSS px at desktop). Selecting “Cafe scene” activated the option and displayed the disclaimer that it is illustrative, not the Cozy Cup interior. At a 383 px viewport, the layout measured 376 px for both viewport and document, with a 342 px canvas; no horizontal overflow observed. |
| Tracking token flow | Verified in code: the private token is kept in session storage and sent in `x-order-tracking-token`; the Next.js proxy forwards that header and the API reads it from the header. No token is put in the tracking URL. A database-backed tracking request was not exercised. |
| Database/payment/storage | Not verified: no live PostgreSQL, Razorpay credentials/webhook, or S3-compatible account was exercised. |
| Lighthouse/device/accessibility/E2E | Not run. No claim is made for LCP, INP, CLS, mobile GPU, or production accessibility targets. |

The active runtime is Node `21.4.0`, outside the `engines` range in `package.json` and outside some dependency engine ranges. Local builds passed, but final validation should use a supported Node version. Docker and `psql` were not available.

`npm audit --omit=dev --parseable` reported **15 production-tree advisories** at review time (5 moderate, 9 high, 1 critical), including transitive NestJS/body-parser/multer, Next.js/PostCSS, and Zod dependency paths. No forced major-version audit fix was applied. Review and remediate these before deployment; `zod` appears unused and is a removal candidate.

## Assumptions and outstanding owner information

The current recommendation and integration use Razorpay and INR-compatible UI conventions, based on repository references; the owner has not supplied a confirmed country, settlement currency, merchant account, or provider onboarding status. No country, address, hours, menu, taxes, reservation capacity, delivery boundary, photography, customer reviews, or legal copy is treated as real.

The owner still needs to provide:

- Country, legal/trading name, full location/address/coordinates, contact details, domain and social links.
- Approved logo/brand guide, colors, typography, packaging, interior references and real photography.
- Menu items, prices/currency, ingredients/allergens, variants, add-ons, stock policy, taxes and approved product images/models.
- Opening hours/holidays/timezone, reservation durations/capacities/confirmation rules, pickup windows, delivery policy and allowed postal codes.
- Coupon/refund/cancellation policies, privacy notice, terms, customer-data retention/deletion policy and applicable tax/legal requirements.
- Payment merchant eligibility, settlement bank/currency, live credentials and webhook secret; storage/CDN account details and access policy.
- Staff roster and final permission boundaries, support/recovery contacts, and commercial-rights confirmation for procedural models.

## Risks and remaining work

1. **Production dependency security:** audit advisories remain; do not deploy until the dependency tree is reviewed and patched without an untested forced upgrade.
2. **Runtime version:** validate on Node `^20.19`, `^22.12`, or `>=24`; the available Node 21 runtime is unsupported.
3. **No live service validation:** apply migrations to clean PostgreSQL and test order/payment/webhook/reservation/media flows with configured local or sandbox services.
4. **No external QA:** run API/browser E2E, keyboard/screen-reader, accessibility, responsive, reduced-motion/no-WebGL, device, and performance tests.
5. **3D identity:** airport cafe is an illustrative third-party model, not the Cozy Cup interior; the generated product models still need written commercial-rights confirmation.
6. **Brand/content:** current placeholders must be replaced only with owner-approved data; never present fictional sample values as verified business facts.
7. **Repository baseline:** all files are untracked; confirm ownership and establish a reviewed Git baseline before production changes.
8. **Operational readiness:** credentials, HTTPS, managed database/storage, backups and restoration, monitoring, payment reconciliation, and rollback remain unverified.

## Approval and release status

Implementation was authorized to proceed. No approval is needed to continue local engineering. A production launch remains blocked by the missing cafe/merchant information, unresolved dependency advisories, unsupported validation runtime, and untested external services. Treat the proposed logo and Razorpay choice as the working direction until the owner supplies any changes; do not fabricate the missing business facts.

**Overall status:** local implementation substantially present; not production-ready and not fully E2E-verified.

Related documents: [`architecture.md`](./architecture.md), [`development-roadmap.md`](./development-roadmap.md), [`3d-asset-inventory.md`](./3d-asset-inventory.md), [`logo-proposal.md`](./logo-proposal.md), [`payment-provider-recommendation.md`](./payment-provider-recommendation.md), and [`deployment-runbook.md`](./deployment-runbook.md).
