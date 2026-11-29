# MEEi Custom VIP Profile — approved plan specification

Status: founder-approved pricing and presentation requirements. This document is a product specification, not a claim that checkout, entitlements, KYC review, or admin tooling is implemented.

## Plan page

Page title must be exactly **Custom VIP Profile**.

Display two plan cards:

| Duration | Price | Display |
| --- | ---: | --- |
| 6 Months | ₹3,999 | Show a green **RECOMMENDED** label on this plan |
| 1 Year | ₹7,199 | Normal plan; no Recommended label |

Show the benefits directly below the price and duration in each plan card. Both plans have the same included benefits; only duration and price differ.

## Included benefits to display

- Custom VIP profile design and premium profile appearance.
- Option to submit valid identity proof for Blue Tick verification.
- Blue Tick is granted only after an authorized reviewer approves the proof; purchasing VIP alone never grants verification.
- Verification decisions are handled through the MEEi backend/admin system.

## Verification administration and permissions

- Main Admin (India/global owner authority): may review and approve/reject verification requests from any country.
- India Admin: may review requests from India only.
- Country Admin: may review requests only for their explicitly assigned country.
- Admin permissions must be enforced server-side, not by hiding UI controls.
- Every review, decision, reviewer, timestamp, and reason must be recorded in an immutable audit trail.
- Admin access must be revocable by Main Admin.
- A country admin must not be able to access another country's identity documents or verification queue.

## Identity-proof privacy and safety

- Collect proof only after clear user consent and explain why it is needed.
- Restrict document access to authorized verification reviewers.
- Encrypt documents in transit and at rest using the selected storage provider's supported controls.
- Avoid logging document images, document numbers, or sensitive identity fields.
- Define retention/deletion periods and appeal/re-review handling before enabling submissions.
- Do not display document details publicly. Public profile exposes only the verification outcome/badge.

## Implementation gates

- Do not award a Blue Tick from a client-side flag or VIP payment callback alone.
- Verification status and reviewer authorization must be authoritative on the server.
- Do not enable checkout or promise automatic verification until payment webhooks, subscription entitlements, KYC review queue, secure document storage, admin RBAC, audit logging, and renewal/expiry behavior are implemented and tested.
- The currently proposed Public User ID migration is separate; do not apply it to live Supabase without explicit owner approval.
