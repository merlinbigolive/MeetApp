# MEEi Creator Authorization — Product Decision Register

**Status:** review-only decision worksheet. Nothing here is implemented or approved for production.

This register supplements `MEEI_CREATOR_AUTHORIZATION_REVIEW.md`. It makes the decisions that must be settled before schema or backend work explicit. Suggested defaults are security recommendations, not decisions made on the product owner's behalf.

## Confirmed product decision

**Initial rollout: India only.** The first Creator Approval and scoped-admin rollout will operate in India. The data model and permission design must remain country-code based and extensible so additional countries can be enabled later without redesigning the authorization system. Worldwide rollout is a later phase, not part of the initial release.

This confirms the geography only. It does not approve production schema changes, admin provisioning, eligibility rules, or backend deployment.

| Decision | Suggested safe default | Why it matters | Approval state |
|---|---|---|---|
| Initial rollout geography | India-only first; country-code-based architecture for later worldwide expansion | Bounds initial operations while avoiding an India-only data model | **Confirmed by product owner** |
| Creator eligibility | Explicit application + manual approval; no automatic approval from profile type, follower count, or client flag | Prevents any authenticated user from obtaining a publisher token | Awaiting product approval |
| Country attribution | Verified account/residency evidence reviewed by an authorized admin; do not trust request-body country alone | Country Admin scope must not be bypassable by changing a client field | Awaiting product approval |
| India Main Admin bootstrap | Provision out-of-band by trusted operator; require MFA and independent second-person approval for grant/replacement | Prevents self-promotion and protects the highest-privilege role | Awaiting product approval |
| Country Admin appointment | Only active India Main Admin may appoint/revoke Country Admin, scoped to India initially; every action audited | Prevents Country Admin privilege escalation | Awaiting product approval |
| Creator self-approval | Prohibited; a different authorized reviewer decides | Separation of duties | Recommended; approval required |
| Rejection and appeal | Return a user-safe reason category; allow one appeal/resubmission path; keep private reviewer notes inaccessible | Fair process without exposing internal moderation details | Awaiting product approval |
| Creator approval expiry | No silent expiry initially; periodic review date may be set, but only explicit server-side state controls access | Avoids unexpected lockout while preserving review capability | Awaiting product approval |
| Suspension/revocation during Live | Immediate server-side termination for suspension, serious restriction, or revoked eligibility; no new start/renewal | Prevents a revoked creator continuing to broadcast | Awaiting product approval |
| Ordinary voluntary stop | Existing owner-authorized end/cancel lifecycle remains idempotent | Preserves current LiveKit lifecycle | Compatible with current design |
| Audit retention | Define a documented retention period before implementation; append-only decision events and restricted reviewer access | Audit data may contain sensitive operational context | Awaiting product approval |
| Admin account recovery | Out-of-band recovery with identity checks and independent audit; never client-side role reset | Prevents account recovery becoming privilege escalation | Awaiting product approval |
| Studio mode availability | Enable only video Live initially; keep 1V1 PK, Multi PK, public/private Audio Room and Punishment PK unavailable until each has server-authoritative contracts | Current Studio kit modes are preview/local-state only | Recommended; approval required |

## Remaining decisions before implementation

1. Define what evidence qualifies a person for creator approval and how country/residency is verified in India.
2. Confirm who operates the initial India Main Admin bootstrap and how that operator is independently authorized.
3. Confirm whether rejected applicants may appeal and how many resubmissions are allowed.
4. Approve the active-Live revocation rule and audit retention period.
5. Confirm creator eligibility criteria and the operational review team/process.

## Implementation boundary

After these decisions are approved, prepare a separate schema/RLS proposal for review. Do not run migrations, change production grants/policies, deploy Edge Functions, or enable the app route until the schema and backend design receive explicit approval. Preserve the existing LiveKit start/activate/heartbeat/end/cancel lifecycle; add authorization checks around it rather than replacing it.
