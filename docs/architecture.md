# Architecture — The Cozy Cup

**Status:** Implemented local architecture; production configuration and service validation remain outstanding.

## As-built structure

```text
The Cozy Cup/
├── src/                         # Next.js App Router storefront and admin UI
├── apps/api/                    # NestJS REST API and API unit tests
├── prisma/                      # PostgreSQL schema, initial migration, client config
├── assets-source/               # Preserved source assets and attribution
├── raw-assets/                  # Original 3D model files; do not overwrite
├── public/models/               # Compressed runtime GLB models and decoder
├── docs/                        # Audit, roadmap, asset inventory and runbooks
├── infra/                       # Docker Compose and API container config
├── scripts/                     # Model generation/inspection utilities
└── .github/workflows/           # CI checks
```

The web project remains at the repository root, and the API is in `apps/api`. This avoids moving existing project files and is the smallest change that establishes a separate trusted API boundary. There is no `apps/web` or `packages/shared-types` workspace yet; introduce one only if an actual build or ownership need justifies moving current source.

## Runtime boundaries

### Next.js web app

- Renders storefront and staff UI; it never connects to PostgreSQL.
- Uses the same-origin `/api/*` proxy to forward requests to NestJS. `API_ORIGIN` is a runtime setting.
- Keeps the cart as a convenience only. The API resolves identifiers against current menu, prices, variants, add-ons, taxes, discounts and configured delivery.
- Loads R3F/Three.js scenes on the client, below the fold where possible. Home has selectable product/environment models; customer-facing product customization can load a product's configured GLB.
- Keeps menu, reservation, contact and order workflows usable when API data or WebGL is unavailable.
- Uses GSAP/ScrollTrigger for restrained section reveals. Reduced-motion preference disables those reveals and auto-motion; there is no scroll hijacking.

### NestJS REST API

- Owns authentication, permission checks, request validation, menu/configuration, orders, payment state, reservations, media authorization and audit events.
- Uses Prisma/PostgreSQL and parameterized Prisma operations; the coupon lock uses a tagged parameterized SQL query.
- Applies a global request throttle plus tighter login/reservation throttles.
- Enables raw request-body access for Razorpay webhook signature verification.
- Uses explicit DTO validation with whitelisting and rejection of unknown fields.

### Database and money

- PostgreSQL is the source of truth; Prisma schema and initial migration describe staff/sessions/permissions, catalog/variants/add-ons, orders/payment attempts/webhook events, coupons, reservations/zones, media and audit records.
- Money uses integer minor units with an ISO currency setting. The API recomputes totals and does not trust browser prices or payment callbacks.
- Order lines preserve variant labels, add-on snapshots and unit-price snapshots for history.
- Coupon pending-redemption records and idempotent webhook identifiers are persisted.
- The migration has been generated and validated offline; it has not been applied to a live database.

## Sessions and role-based access

Staff authentication uses server-side opaque sessions. The session cookie is HTTP-only, `SameSite=Lax`, path `/`, and `Secure` in production. A separate CSRF cookie/token is validated for browser state-changing requests. API guards—not Next.js route visibility—are authoritative. Login is rate-limited; deactivation revokes active sessions.

| Permission | Owner | Manager | Barista | Front-of-house |
|---|---:|---:|---:|---:|
| Read analytics | Yes | Yes | No | No |
| Change business settings | Yes | Yes | No | No |
| Manage coupons | Yes | Yes | No | No |
| Manage categories/products/variants/add-ons/prices | Yes | Yes | No | No |
| Mark menu products available/unavailable | Yes | Yes | Yes | No |
| Upload/manage media | Yes | Yes | No | No |
| Read orders and operational queue | Yes | Yes | Yes | Yes |
| Advance order status | Yes | Yes | Yes | No |
| Manage reservations | Yes | Yes | No | Yes |
| Create/update seating zones | Yes | Yes | No | No |
| Manage staff and permissions | Yes | No by default | No | No |

Permissions are named capabilities checked in NestJS guards. Owner-managed per-staff overrides are supported and audited. Review the override matrix before launch, especially any override that expands a role beyond its standard bundle.

## Order, payment and reservation invariants

- Order lifecycle is constrained to `PENDING_PAYMENT → PLACED → ACCEPTED → PREPARING → READY → COMPLETED`, with explicit cancellation/payment-failure paths.
- The API resolves each active menu item, active variant, and available linked add-on before pricing. Unknown/inactive/stock-ineligible identifiers fail checkout.
- Currency, tax, discounts, delivery fee and configured postal-code allowlist are authoritative server settings.
- Razorpay order creation uses a server-side key and persisted total. Production key ID must use the live prefix; development requires a test key prefix.
- A browser checkout callback is not proof of payment. The API verifies the webhook HMAC on raw bytes, matches amount/currency/order references, persists event identity and processes duplicate events idempotently.
- Reservation requests require an explicit timezone, future slot, configured opening hours/duration and active seating zone. A database transaction, per-zone advisory lock, overlap/capacity calculation and serializable isolation protect capacity.
- Business/customer PII is selected only when needed. Order tracking uses a high-entropy secret whose hash is stored; staff order views omit customer contact fields.

## Media and 3D delivery

The API issues short-lived S3-compatible signed upload URLs and stores uploaded media metadata. Completion validates ownership, expected size/type and file signature. Storage endpoints/credentials remain owner configuration. Public media URLs are not a substitute for content-rights review.

Source 3D assets are kept separate from optimized runtime models. The runtime environment model is the licensed Airport Cafe asset and is displayed only as an illustrative environment; it must not be presented as The Cozy Cup's real interior. Procedural cup/bag/pastry models need rights confirmation. All scenes need desktop/mobile, reduced-motion, off-screen, slow-network, missing-model and no-WebGL QA before launch; see [`3d-asset-inventory.md`](./3d-asset-inventory.md).

## Provider and deployment choices

| Concern | Current implementation | Outstanding validation |
|---|---|---|
| Web | Next.js 15, React 19, TypeScript, Tailwind | Device, accessibility, performance and deployment tests |
| 3D / motion | Three.js, R3F, Drei, GSAP/ScrollTrigger | Verify model fit/rendering and mobile GPU budget |
| API | NestJS 10 REST API | Update/triage audit advisories; validate on supported Node |
| Database | PostgreSQL + Prisma | Apply migrations and test concurrency against PostgreSQL |
| Payments | Razorpay order/webhook code | Merchant country/currency/account, sandbox and reconciliation |
| Media | S3-compatible signed-upload flow | Configure bucket/CDN/CORS/credentials and exercise upload |
| Local operations | Docker Compose, CI, runbook | Docker unavailable in this environment; no staging/production deploy |

No separate cache, queue or microservice is required by current measured needs. Do not introduce Redis or a monorepo manager without a concrete reason. Production requires HTTPS, managed secrets, least-privilege storage/database identities, tested backups/restoration, monitoring, migration/rollback steps and payment reconciliation.

## Risks and open decisions

- The available Node runtime (21.4.0) is outside the declared supported engine range.
- Production-tree npm audit findings remain. Avoid forced major upgrades; resolve and retest dependency fixes before deployment.
- The cafe's country, currency, tax, hours, address, menu, reservation rules, delivery boundary, policies and contacts are not provided.
- Live payment and storage services have not been configured or verified.
- The repository is currently untracked in Git; establish a reviewed baseline.
- Full API/browser E2E, Lighthouse, accessibility and target-device tests are outstanding.
