# MEEi Creator Authorization — Product Decision Register

**Status:** review-only decision worksheet. Confirmed product decisions are recorded below; nothing here is implemented or approved for production.

This register supplements `MEEI_CREATOR_AUTHORIZATION_REVIEW.md`. It makes the decisions that must be settled before schema or backend work explicit. Suggested defaults are security recommendations, not decisions made on the product owner's behalf.

## Confirmed product decision

**Initial rollout: India only.** The first Creator Approval and scoped-admin rollout will operate in India. The data model and permission design must remain country-code based and extensible so additional countries can be enabled later without redesigning the authorization system. Worldwide rollout is a later phase, not part of the initial release.

This confirms the geography only. It does not approve production schema changes, admin provisioning, eligibility rules, or backend deployment.

## Confirmed admin-control decision

**Initial control authority: India Main Admin only.** During the India-first phase, the India Main Admin is the sole authority that can grant, change, suspend, or revoke Admin Panel access for another existing MEEi user. The Main Admin does this from the Admin Panel by selecting the user and explicitly turning Admin Panel access ON or OFF.

**Separate Employee and Admin roles are required.** When turning access ON, Main Admin selects the role and individually assigns the minimum necessary permissions:
- **Employee:** staff access only to the specific operational sections/actions assigned by Main Admin; no admin-management or role-granting authority by default.
- **Admin:** elevated operational permissions explicitly selected by Main Admin; never automatically equivalent to India Main Admin or unrestricted super-admin.
- **India Main Admin:** the top-level authority, provisioned through a separate trusted bootstrap process; this role cannot be granted by the ordinary Admin Panel ON switch.

The ON switch is not an unrestricted super-admin grant. The system must record who granted or changed access, which user was affected, the role and permission scope, the reason, and the timestamp. Turning access OFF must revoke server-side authorization, not merely hide the UI. A normal user cannot grant access to themselves. Employees and Admins cannot appoint or promote another admin unless the Main Admin explicitly delegates a separately approved, narrowly scoped authority.

For the initial India phase, no Country Admin independently controls admin appointments. In a later worldwide phase, the India Main Admin can appoint a Country Admin for a specific country and define that admin's country scope and permissions. Country Admins remain subordinate to Main Admin authority and cannot grant themselves broader or cross-country access.

This is a product-level authorization decision recorded for design. It does not authorize production schema changes, role grants, RLS/policy changes, Edge Function deployment, or live user access changes.

| Decision | Suggested safe default | Why it matters | Approval state |
|---|---|---|---|
| Initial rollout geography | India-only first; country-code-based architecture for later worldwide expansion | Bounds initial operations while avoiding an India-only data model | **Confirmed by product owner** |
| Creator eligibility | Explicit application + manual approval; no automatic approval from profile type, follower count, or client flag | Prevents any authenticated user from obtaining a publisher token | Awaiting product approval |
| Country attribution | Verified account/residency evidence reviewed by an authorized admin; do not trust request-body country alone | Country Admin scope must not be bypassable by changing a client field | Awaiting product approval |
| India Main Admin bootstrap | Provision out-of-band by trusted operator; require MFA and independent second-person approval for grant/replacement | Prevents self-promotion and protects the highest-privilege role | Awaiting product approval |
| Admin Panel access grant/revoke | India Main Admin alone selects an existing user and turns access ON/OFF; role and each permission are selected explicitly and audited | Prevents self-promotion and avoids treating UI visibility as authorization | **Confirmed by product owner** |
| Staff role separation | Separate Employee and Admin roles; Main Admin assigns least-privilege permissions; Main Admin remains a separately provisioned top-level role | Prevents ordinary staff/admin accounts from inheriting Main Admin powers | **Confirmed by product owner** |
| Country Admin appointment | No independent Country Admin authority in the initial India phase. In a later worldwide phase, only Main Admin may appoint/revoke country-scoped Country Admins | Prevents Country Admin privilege escalation and preserves central control | **Confirmed by product owner** |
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
3. Define the exact permission catalogue for Employee and Admin roles (which Admin Panel sections and actions each permission controls).
4. Confirm whether rejected applicants may appeal and how many resubmissions are allowed.
5. Approve the active-Live revocation rule and audit retention period.
6. Confirm creator eligibility criteria and the operational review team/process.

## Implementation boundary

After these decisions are approved, prepare a separate schema/RLS proposal for review. Do not run migrations, change production grants/policies, deploy Edge Functions, or enable the app route until the schema and backend design receive explicit approval. Preserve the existing LiveKit start/activate/heartbeat/end/cancel lifecycle; add authorization checks around it rather than replacing it.
