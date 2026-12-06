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
| Permission catalogue | Use the permission matrix below as the approved design baseline; Main Admin assigns individual permissions and scope | Defines exactly what an assigned staff member can view or change | **Confirmed by product owner for design** |
| Creator self-approval | Prohibited; a different authorized reviewer decides | Separation of duties | Recommended; approval required |
| Rejection and appeal | Return a user-safe reason category; allow one appeal/resubmission path; keep private reviewer notes inaccessible | Fair process without exposing internal moderation details | Awaiting product approval |
| Creator approval expiry | No silent expiry initially; periodic review date may be set, but only explicit server-side state controls access | Avoids unexpected lockout while preserving review capability | Awaiting product approval |
| Suspension/revocation during Live | Notify the creator first; allow **2 minutes** to end the Live voluntarily, then terminate server-side. Immediate termination remains available for an imminent/serious safety threat or where law requires it | Gives the creator notice without allowing a safety restriction to be bypassed | **Confirmed by product owner for design** |
| Ordinary voluntary stop | Existing owner-authorized end/cancel lifecycle remains idempotent | Preserves current LiveKit lifecycle | Compatible with current design |
| Audit retention | Define a documented retention period before implementation; append-only decision events and restricted reviewer access | Audit data may contain sensitive operational context | Awaiting product approval |
| Admin account recovery | Out-of-band recovery with identity checks and independent audit; never client-side role reset | Prevents account recovery becoming privilege escalation | Awaiting product approval |
| Studio mode availability | Enable only video Live initially; keep 1V1 PK, Multi PK, public/private Audio Room and Punishment PK unavailable until each has server-authoritative contracts | Current Studio kit modes are preview/local-state only | Recommended; approval required |

## Proposed permission catalogue — review only

The following granular permission set for the India-first Admin Panel is **approved by the product owner as the design baseline**. It is not implemented or active. Main Admin assigns permission IDs individually; the words Employee and Admin do not silently imply a fixed bundle of powers. Any future changes to this catalogue require explicit review.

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

## Proposed next-stage security decisions — awaiting product approval

These are recommended defaults for review. They are not approved product rules, legal advice, production schema, or deployed controls.

| Decision | Proposed safe default | Important safeguards | Approval state |
|---|---|---|---|
| Creator minimum age | Require creator to meet the applicable legal minimum age for live broadcasting; use 18+ as the conservative initial India proposal, subject to legal review | Do not infer age from profile photos or self-entered public bio; collect only the minimum verification result needed | Awaiting product approval |
| Creator account standing | Require an active account with no current disqualifying safety/security restriction; use documented, consistent review criteria | Do not auto-approve based on follower count, profile type, popularity or client flags | Awaiting product approval |
| Creator application review | Keep application short and low-friction; review only the minimum eligibility information needed at onboarding | Record reviewer, decision, reason category and timestamp; defer identity-document verification to first withdrawal unless a legal/safety requirement requires it earlier | Confirmed by product owner for design |
| India identity/country evidence | Use a privacy-minimizing, trusted verification process appropriate to the purpose; accept equivalent lawful evidence rather than making one document the only route | Prefer storing verification outcome, provider/reference and minimal metadata; avoid retaining full identity-document images or full Aadhaar numbers unless separately justified and legally approved | Awaiting product approval |
| India Main Admin bootstrap | Owner-designated Main Admin account provisioned out-of-band by a trusted operator; require strong MFA/passkey and an independently verified approval for initial grant or replacement | Never expose a Main Admin grant button to ordinary Admin Panel roles; log the operator, approver, target identity, reason and timestamp | Awaiting product approval |
| Main Admin recovery | Recovery only through a documented out-of-band identity-check process with independent review; immediately revoke lost-device/session credentials | No support agent or ordinary Admin can reset their own or another user's Main Admin role | Awaiting product approval |
| Rejected creator application | Give applicant a safe, understandable reason category and one appeal/resubmission opportunity; route appeal to a different authorized reviewer | Keep private reviewer notes and sensitive evidence hidden from applicant; audit the appeal decision | Awaiting product approval |
| Creator eligibility suspension/revocation | Revoke eligibility server-side immediately when an authorized suspension/revocation takes effect; block new starts and activations | Recheck authorization at both LiveKit start and activate; don't rely on the app's cached state | Awaiting product approval |
| Active Live during revocation | Send an in-app notification and visible Live warning; allow 2 minutes for voluntary end, then enforce server-side termination, except where immediate action is required for an imminent/serious safety threat or by law | Preserve audit evidence; ordinary voluntary creator end continues to use the existing owner-authorized end/cancel lifecycle | **Confirmed by product owner for design** |
| Audit retention | Define a documented retention schedule after legal/privacy review; proposed baseline is 24 months for security/admin decision events, with shorter retention where lawful and appropriate | Minimize personal data, restrict access, protect against ordinary staff/admin edits, and document deletion/hold rules | Awaiting product approval |
| Reviewer team | Initially only named, permissioned reviewers selected by India Main Admin; separate application viewing from decision permission | No self-approval; periodically review/revoke unused reviewer permissions | Awaiting product approval |

### Verification and privacy design notes

- A verification check should answer only the question needed for the workflow (for example, verified identity/age/country result), not create a general-purpose identity-document archive.
- Do not assume Aadhaar is mandatory. Any Aadhaar-related flow must be separately assessed for lawful basis, consent, permitted verification method and data minimization before implementation.
- Never store passwords, OTPs, full payment credentials or raw identity-document images in the creator-eligibility record.
- Country scope must come from a trusted verification/review result, not a client-supplied country code. A user's travel or temporary location must not silently rewrite their verified admin scope.
- If verification is unavailable, inconclusive or disputed, fail closed for creator approval while offering a documented manual review path; do not silently treat missing evidence as approval.

### Product decision recorded — lightweight Creator onboarding and first-withdrawal verification

**Confirmed by product owner for design:** Creator application/onboarding should be simple, short and low-friction so new creators can join easily. Do not require a lengthy identity-document process merely to submit a Creator application or begin the approved Creator onboarding flow.

**Verification timing:** perform the required identity/user verification when a Creator submits their first withdrawal request. The first withdrawal must remain pending and must not be paid until the required verification and applicable payout checks are successfully completed. Record the verification outcome and minimum necessary audit metadata; protect any evidence under restricted access and a documented retention/deletion policy.

**Important separation:** Creator onboarding approval and payout identity verification are separate decisions. A simple application does not mean automatic approval, and first-withdrawal verification does not itself grant Creator approval. MEEi must still apply any legally required age, safety, sanctions/fraud or platform eligibility checks at the appropriate stage. Before implementation, the exact minimum application fields, withdrawal verification method, lawful basis, payout-provider requirements and retention schedule need separate legal/privacy/security review. Do not collect identity documents earlier than necessary.

**Relationship to earlier verification options:** the previously approved provider-based and manual-review verification routes are retained as alternatives for the first-withdrawal verification stage, not as a burdensome default requirement for initial Creator application.

**Approval boundary:** this records the product flow and verification timing for design only. It does not approve a specific provider, document list, payment/payout integration, database/storage change, migration, RLS policy, Edge Function deployment or production change.

### Product decision recorded — rejected Creator appeal and resubmission

**Confirmed by product owner for design:** a rejected Creator applicant may submit one appeal and one resubmission opportunity. The appeal should be reviewed by a different authorized reviewer where operationally possible; the applicant must not review or decide their own appeal.

The applicant receives a clear, safe reason category and guidance on what can be corrected, without exposing confidential reviewer notes, abuse-detection signals or another person's data. Both the original decision and appeal outcome must be auditable. A new application after the one permitted resubmission is not automatically accepted and requires a separately approved policy if needed.

**Approval boundary:** this approves the one-appeal/one-resubmission product rule for design only. It does not implement application tables, reviewer workflows, notifications, storage, RLS or production changes.

### Product decision recorded — India Main Admin ownership

**Confirmed by product owner for design:** the India Main Admin account belongs to the MEEi app owner. The app owner is the sole authority for the initial Main Admin identity and its control. It is not a role selected or granted by an ordinary Admin, Employee, Country Admin, or support operator.

**Security implementation requirements:** provision the owner identity through a trusted, out-of-band bootstrap; verify ownership independently; require strong MFA/passkey; protect recovery with a documented owner-controlled process; and audit initial provisioning, recovery, replacement and revocation events. A technical operator may assist with setup but cannot choose the owner, retain independent Main Admin authority, or promote themselves.

**Approval boundary:** this records the ownership rule for design. The exact bootstrap/recovery procedure, technical operator duties, MFA method and production authorization implementation remain subject to a separate security review and explicit implementation approval.

### Product decision recorded — India creator verification options

**Confirmed by product owner for design:** applicants may choose either of these verification routes:
1. Government identity verification through a trusted verification provider.
2. Manual document review by specifically authorized MEEi reviewers.

Both routes must meet the same minimum verification standard and return a trusted, auditable outcome. The manual route is an alternative for applicants who cannot or do not wish to use the provider route; it is not an automatic approval path.

**Privacy/security conditions:** collect only evidence necessary for the verification purpose; prefer retaining the verification result and minimal audit metadata over retaining full document images or full identity numbers. Restrict access to manual-review evidence to specifically authorized reviewers, encrypt it, define a short documented retention/deletion schedule, and never expose it to ordinary staff, other creators or public profile surfaces. Any provider, document type, lawful basis, consent wording, retention period and operational process must receive separate legal/privacy/security review before implementation.

**Approval boundary:** this approves the two-route product design only. It does not approve a particular provider, Aadhaar-specific flow, document list, production schema, storage bucket/policies, migration, Edge Function, or live deployment.

## Remaining decisions before implementation

1. Define the minimum short Creator application fields and the specific eligibility checks required at onboarding, without unnecessary document collection.
2. Select and review the provider/manual verification method, accepted evidence, lawful basis, consent wording and retention/deletion process for first withdrawal; identify any legally required earlier checks.
3. Confirm the owner-designated Main Admin bootstrap and independent recovery/approval process.
4. Design the one-appeal/one-resubmission workflow, reviewer separation, applicant-safe reason categories and audit events.
5. Confirm immediate server-side termination of active Live on safety-related eligibility revocation.
6. Approve an audit retention period after legal/privacy review (24 months is only a proposal).
7. Name the initial reviewer function/team and decide who can receive `creator_applications.decide`.

## Implementation boundary

After these decisions are approved, prepare a separate schema/RLS proposal for review. Do not run migrations, change production grants/policies, deploy Edge Functions, or enable the app route until the schema and backend design receive explicit approval. Preserve the existing LiveKit start/activate/heartbeat/end/cancel lifecycle; add authorization checks around it rather than replacing it.


### Product decision recorded — creator notice before safety-related Live termination

**Confirmed by product owner for design:** when a Creator's eligibility is suspended or revoked while they are already Live, MEEi should notify the Creator first. The notice should appear in-app and on the active Live screen, give a clear user-safe reason category, and explain that the Live must end. The Creator should be given an opportunity to end the Live voluntarily before server-side enforcement.

**Safety exception:** MEEi may terminate immediately without waiting where there is an imminent or serious safety threat, or where applicable law requires immediate action. The server remains authoritative; a notification does not grant permission to continue broadcasting after a restriction takes effect.

**Confirmed notice window:** for ordinary safety-related suspension/revocation, give the Creator **2 minutes** after the in-app notification and visible Live warning to end the Live voluntarily. If the Creator does not end it within that window, the server ends the Live. For an imminent or serious safety threat, or where applicable law requires immediate action, MEEi may terminate without waiting. The immediate-termination exception must be applied by authorized server-side policy and recorded in the audit trail.

**Approval boundary:** this records the notice-first product rule for design only. It does not authorize changes to the deployed LiveKit function, database, notifications, policies, or production behavior.
