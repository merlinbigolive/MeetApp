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
| Permission catalogue | See proposed permission matrix below; all permission IDs, role eligibility and scope rules remain subject to product-owner approval | Defines exactly what an assigned staff member can view or change | **Proposed — not approved** |
| Creator self-approval | Prohibited; a different authorized reviewer decides | Separation of duties | Recommended; approval required |
| Rejection and appeal | Return a user-safe reason category; allow one appeal/resubmission path; keep private reviewer notes inaccessible | Fair process without exposing internal moderation details | Awaiting product approval |
| Creator approval expiry | No silent expiry initially; periodic review date may be set, but only explicit server-side state controls access | Avoids unexpected lockout while preserving review capability | Awaiting product approval |
| Suspension/revocation during Live | Immediate server-side termination for suspension, serious restriction, or revoked eligibility; no new start/renewal | Prevents a revoked creator continuing to broadcast | Awaiting product approval |
| Ordinary voluntary stop | Existing owner-authorized end/cancel lifecycle remains idempotent | Preserves current LiveKit lifecycle | Compatible with current design |
| Audit retention | Define a documented retention period before implementation; append-only decision events and restricted reviewer access | Audit data may contain sensitive operational context | Awaiting product approval |
| Admin account recovery | Out-of-band recovery with identity checks and independent audit; never client-side role reset | Prevents account recovery becoming privilege escalation | Awaiting product approval |
| Studio mode availability | Enable only video Live initially; keep 1V1 PK, Multi PK, public/private Audio Room and Punishment PK unavailable until each has server-authoritative contracts | Current Studio kit modes are preview/local-state only | Recommended; approval required |

## Proposed permission catalogue — review only

The following is a suggested granular permission set for the India-first Admin Panel. It is **not approved, implemented, or active**. Main Admin should assign permission IDs individually; the words Employee and Admin must not silently imply a fixed bundle of powers.

| Permission ID | Admin Panel section / action | Suggested Employee eligibility | Suggested Admin eligibility | Default safety boundary |
|---|---|---:|---:|---|
| `dashboard.read` | View operational dashboard | Yes | Yes | Read-only; show only data within assigned scope |
| `users.read_limited` | Search users and view permitted public/account status fields | Yes | Yes | Mask private contact, identity and security data unless a separate approved need exists |
| `users.support_update` | Apply approved support-only account notes or workflow tags | Yes | Yes | No role changes, account ownership changes, or security-setting changes |
| `reports.read` | View user-submitted reports | Yes | Yes | Scope-limited; sensitive evidence access logged |
| `reports.review` | Resolve/reject reports using approved outcomes | Optional | Yes | Every decision records actor, reason and target; no policy editing |
| `content.review` | Review reported posts, reels, videos and comments | Optional | Yes | Only approved moderation actions; no direct database access |
| `content.moderate` | Hide/remove content or apply an approved content restriction | No by default | Optional | Separate explicit grant; reason required; appeal/audit trail retained |
| `creator_applications.read` | View creator applications and review queue | Yes | Yes | Private applicant evidence is need-to-know and access-logged |
| `creator_applications.decide` | Approve, reject, suspend or reinstate creator eligibility | No by default | Optional | Separate explicit grant; never allow a reviewer to approve their own application |
| `live.monitor` | View active Live status and operational health | Yes | Yes | Monitoring only; no creator token or session ownership |
| `live.moderate` | Apply permitted in-Live moderation actions | Optional | Optional | Server checks session scope and moderation authority for every action |
| `support.tickets.manage` | Handle user support requests | Yes | Yes | No access to unrelated private conversations or credentials |
| `analytics.read` | View approved aggregate operational analytics | Optional | Yes | Aggregated/minimized data; no unrestricted personal-data export |
| `finance.read_limited` | View approved read-only financial summaries | No by default | Optional | No balances adjustment, gifts/Beans/Diamonds mutation, refunds, withdrawals or payouts |
| `audit.read_scoped` | View audit events for assigned operational scope | No by default | Optional | Read-only; sensitive fields minimized; no edit/delete/export by default |

### Main Admin-only capabilities — never assignable through ordinary Employee/Admin permissions

- Grant, change, suspend or revoke Employee/Admin access and permission assignments.
- Provision, replace or recover the India Main Admin identity.
- Change global authorization policy, permission definitions, security configuration, RLS, database grants, Edge Functions or production secrets.
- Delete, rewrite or disable audit history.
- Execute or approve payouts, alter creator balances, mint/burn Beans or Diamonds, or perform financial ledger corrections.
- Grant a user access to data or operations outside the assigned India scope.

### Permission enforcement rules

1. **Deny by default:** no permission means no access, including through direct API/RPC calls; hiding a screen or button is not authorization.
2. **Server-side checks:** every read and mutation checks the authenticated actor, active role, exact permission, target resource and assigned scope. Client-supplied role, country, user ID or permission claims are never trusted.
3. **Separate view from action:** read permissions do not imply update, moderation, approval, export or deletion rights.
4. **Least privilege:** Main Admin assigns only the minimum required permissions; Employee is the default operational role when elevated Admin rights are not necessary.
5. **Immediate revocation:** turning Admin Panel access OFF or removing a permission invalidates server-side access promptly, including existing sessions/tokens where applicable.
6. **Audit every sensitive action:** record actor, target, permission/action, scope, outcome, reason and timestamp. Audit records are append-only to ordinary staff/admin roles.
7. **No unrestricted exports:** bulk export, identity-document access, private message access, financial mutation and payout execution are excluded from this proposed catalogue and require separate product/security review.
8. **India scope first:** all operational permissions are constrained to the India rollout. Later Country Admin permissions must be explicitly country-scoped and remain subordinate to Main Admin.

## Remaining decisions before implementation

1. Define what evidence qualifies a person for creator approval and how country/residency is verified in India.
2. Confirm who operates the initial India Main Admin bootstrap and how that operator is independently authorized.
3. Review and approve or revise the proposed permission catalogue, including which optional permissions Employee and Admin may receive.
4. Confirm whether rejected applicants may appeal and how many resubmissions are allowed.
5. Approve the active-Live revocation rule and audit retention period.
6. Confirm creator eligibility criteria and the operational review team/process.

## Implementation boundary

After these decisions are approved, prepare a separate schema/RLS proposal for review. Do not run migrations, change production grants/policies, deploy Edge Functions, or enable the app route until the schema and backend design receive explicit approval. Preserve the existing LiveKit start/activate/heartbeat/end/cancel lifecycle; add authorization checks around it rather than replacing it.
