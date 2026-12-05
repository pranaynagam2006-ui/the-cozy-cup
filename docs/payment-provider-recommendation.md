# Payment Provider Comparison and Recommendation

**Status:** Razorpay is the working provider in the local implementation following the owner's authorization to proceed; production eligibility/account details remain unverified.  
**Reviewed:** 2026-12-03  
**Assumption to confirm:** the blueprint/repository suggest India and INR (Bengaluru / Razorpay / ₹), but the owner has not confirmed the cafe's country or settlement currency in this engagement.

## Recommendation

**Recommend Razorpay as the primary provider, conditional on confirming the cafe is an India-based merchant settling in INR and Razorpay approves the account.** This best fits the blueprint's domestic UPI/card/netbanking checkout, has published India pricing, test mode, webhook signature verification, refunds, and an official Node SDK. The repository already references Razorpay, but that is not evidence that the owner selected or approved it.

The local API contains Razorpay order creation and signed-webhook handling. No provider credentials have been supplied, and no real payment or webhook has been exercised. Use sandbox credentials only in development; store secrets only in server-side configuration. The owner's blanket authorization to proceed does not establish merchant eligibility, region, settlement currency/bank, refund policy, or reconciliation requirements. Confirm those before live mode.

## Comparison for a single-location cafe

| Criterion | Razorpay | Stripe | PayPal |
|---|---|---|---|
| **Regional fit / currencies** | Strong fit if the cafe is in India: domestic gateway methods and INR settlement are the intended local use. International payments have separate eligibility/pricing. | Stripe's India documentation says India accounts are invite-only and describes export/international payments; account eligibility and domestic method coverage need confirmation. India pricing lists domestic Indian cards. | PayPal's India merchant-fee and acceptance pages were inaccessible during this review (HTTP 403). Exact domestic eligibility, methods, and settlement currencies must be confirmed directly; do not assume it covers local UPI checkout. |
| **Published fees** | Official India pricing page reports 2% platform fee per successful domestic transaction, plus 18% GST on the fee; ₹0 setup/AMC and ₹0 refund fee on the listed standard plan. Confirm account-specific rates, method exceptions, and settlement charges. | Official India pricing lists 2% for cards issued in India, 3% for cards issued outside India, and additional currency-conversion pricing; international Amex and other presentment cases differ. Confirm current account terms and applicable taxes. | No exact figure quoted because the official India merchant-fee page could not be verified in this review. PayPal fees can vary by transaction type, cross-border status, and currency conversion; request a current India merchant schedule before comparison. |
| **Webhooks / signature verification** | HMAC signature in `X-Razorpay-Signature`; validate against the exact raw body. Test-mode events are available. Persist event IDs and process idempotently. | Strong documented signature verification, event retry/recovery guidance, and sandbox testing. Verify signatures on raw request bytes and deduplicate event IDs. | PayPal provides webhook APIs/verification workflows; exact account/product configuration and retry behavior should be validated in sandbox before approval. |
| **Sandbox** | Test mode documented for integration and webhook testing. | Test/sandbox environments and test cards documented. India account invitation/activation remains a dependency. | PayPal developer sandbox is available; confirm country/product eligibility and test account behavior. |
| **Refund and reconciliation** | Full/partial refunds through API and dashboard; refund state can be pending/processed/failed depending on account configuration. Validate settlement reports, payout timing, and transaction exports with the owner. | API/dashboard full/partial refunds; original processing fees are not returned per the cited documentation. Dashboard/event tooling is mature; verify settlement reports and Indian export needs. | Refund capability is available in PayPal checkout flows, but fees, settlement, export/reconciliation reports, and account eligibility need merchant-specific verification. |
| **PCI scope** | Use provider-hosted/standard checkout so raw card data does not touch cafe servers. This reduces exposure but does not remove merchant PCI obligations. Confirm the applicable SAQ with the acquirer/provider. | Use hosted Checkout or provider-hosted components; do not store or proxy card numbers. Scope still depends on the final integration and merchant environment. | Use PayPal-hosted approval/checkout components; do not handle card credentials. Merchant compliance obligations remain and must be confirmed. |
| **NestJS / Node maturity** | Official Node.js SDK and Node integration docs. NestJS can wrap it in a provider service; no official NestJS-specific module was verified. | Official, widely used `stripe-node` SDK, typed APIs and documented webhook tooling; straightforward NestJS service integration. No official NestJS-specific module is required. | Integrates through PayPal REST/JS APIs from NestJS. A current first-party NestJS module and India-specific server SDK suitability were not verified here. |
| **Overall fit** | **Best candidate for India/INR local cafe**, pending location/account confirmation. | Strong developer platform, but India onboarding restrictions and local method fit are material risks for a small local cafe. | Useful if international PayPal-branded checkout is a business need; not selected as the sole local checkout without verified India domestic acceptance and pricing. |

## Decision rationale and guardrails

If the cafe is an India/INR single-location business, local UPI acceptance and merchant onboarding certainty matter more than broad international card reach. Razorpay's published fee is transparent for domestic payments and its documented Node SDK, test mode, webhook validation, and refund workflows fit the NestJS boundary. Stripe is technically mature but its India account-access constraints need confirmation. PayPal's current India fee/acceptance details could not be verified from accessible official pages, so no fee or domestic-acceptance claim is made. If the owner operates in another country or currency, revisit the recommendation before configuring checkout.

For any chosen provider:

1. Keep all secrets server-side and out of Git, Docker images, browser bundles, and logs.
2. Calculate and persist the order total/currency on the API before creating a provider order.
3. Treat the signed webhook—not a browser redirect—as payment confirmation; compare provider amount, currency, order reference, and status.
4. Verify signatures over the required raw request body; persist unique event IDs and process events idempotently.
5. Store provider payment/refund/settlement references for reconciliation; build pending/failed payment recovery.
6. Confirm PCI scope and applicable local tax, export, consumer, and privacy obligations with the provider and qualified advisers.

## Sources checked

- Razorpay India pricing (page states last updated May 2026): <https://razorpay.com/pricing/>
- Razorpay Standard Checkout prerequisites and Node SDK links: <https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/>
- Razorpay webhook validation/test guidance: <https://razorpay.com/docs/webhooks/validate-test/>
- Razorpay refund lifecycle and dashboard/API support: <https://razorpay.com/docs/payments/refunds/>
- Razorpay official Node SDK: <https://github.com/razorpay/razorpay-node>
- Stripe India pricing: <https://stripe.com/in/pricing>
- Stripe India invite-only / international payment requirements: <https://docs.stripe.com/india-accept-international-payments>
- Stripe webhook delivery/signature and recovery guidance: <https://docs.stripe.com/events/manage-webhook-endpoints>
- Stripe refund behavior: <https://docs.stripe.com/refunds>
- Stripe official Node SDK: <https://github.com/stripe/stripe-node>
- PayPal REST webhook documentation: <https://developer.paypal.com/api/rest/webhooks/>
- PayPal India merchant fee and acceptance pages were attempted but returned HTTP 403; confirm the current merchant fee schedule and local eligibility directly with PayPal.
