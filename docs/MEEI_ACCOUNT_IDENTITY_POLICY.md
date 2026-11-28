# MEEi Account Identity and Profile Rules

This document records the approved product rules for usernames, numeric User IDs, date of birth, and gender. These are product requirements; they are not evidence that the corresponding application flows or database controls are already implemented.

## Username

- Usernames must be between four and six characters long, inclusive.
- Users may use lowercase letters (`a-z`), numbers (`0-9`), or a combination of both (for example, `king`, `1234`, `ab12`, or `deenu1`).
- Do not allow spaces or punctuation/symbols in usernames; in particular, `@`, `#`, comma, period/dot, underscore, and forward slash are not allowed.
- Usernames are normalized to lowercase before uniqueness checks and storage/display.
- Usernames must be unique after lowercase normalization.
- Reserved official MEEi, country-account, Live House, and moderation identities remain protected from ordinary users.
- The official Live House account uses the reserved username/handle `LiveHouse`. Under the existing lowercase-normalization rule, its stored normalized value is `livehouse`; the official account may present the canonical display casing `LiveHouse`.
- `livehouse` is the sole 9-character exception to the ordinary 4–6 character username limit, and only a trusted service-role account provisioning operation may assign it. Ordinary users must be blocked server-side from registering, changing to, or recovering this reserved username. This exception applies to the username/handle only; Public User IDs remain limited to 4–6 alphanumeric characters.
- Any route or deep link that contains a username must validate the 4–6 character alphanumeric format and safely encode the value as a URL path/query component.

## Permanently reserved identifier

- The value `123456` is one permanently reserved MEEi identifier. No user may claim, select, receive, restore, or recover `123456` as either a custom username or a numeric public User ID. Enforce this single reservation server-side/database-side across registration, assignment, username changes, ID changes/resets, and account recovery; client-side blocking alone is insufficient.

## Public User ID

- Assign every new account a unique six-digit numeric Public User ID in the range 100000–999999 (exactly six decimal digits; no leading zero).
- When a user changes their ID, accept 4–6 characters consisting only of letters (`a-z`) and/or numbers (`0-9`). Mixed alphanumeric IDs are valid; spaces and symbols are not. Normalize changed IDs to lowercase before reservation and display.
- The value `123456` is permanently reserved by MEEi and must never be assigned, claimed, selected, or restored as any user's public User ID. Enforce this reservation server-side/database-side, not only in the client.
- A user may request one free ID change every six months.
- A user may instead use SVIP Points for unlimited ID resets/changes, at a cost of 50 SVIP Points per successful SVIP action.
- SVIP actions are not subject to the six-month waiting period.
- An SVIP reset restores the exact original six-digit numeric ID assigned when the account was first created; it does not generate an arbitrary replacement ID.
- The original ID must remain permanently reserved to that same account and must never be assigned to another user.
- Any newly selected ID must be 4–6 alphanumeric characters, must not equal the permanently reserved value `123456`, and must be unique and reserved atomically on the server.
- Keep an auditable server-side history of ID changes, including method, timestamp, and SVIP deduction where applicable.
- Validate the 4–6 character alphanumeric format for custom changes, reserved values, uniqueness, ownership, cooldowns, and SVIP balance on the server for every assignment/change/reset path. Initial account assignment remains six numeric digits. Never rely on client-side validation alone.

## Premium Public User IDs

- Eligible custom Public User IDs are a paid Premium category, including short numeric IDs such as `1234` and `12345`, alphabetic IDs such as `ABCD` and `ABCDEF`, and other eligible 4–6 character alphanumeric IDs.
- The approved Premium Public User ID subscription is annual only: ₹3,600 paid in one upfront payment for 12 months. The ₹300/month figure is an equivalent price breakdown only; monthly instalments or monthly billing are not offered.
- Premium ID access must be backed by an active, server-verified annual subscription entitlement covering the full 12-month term. A client-side flag or successful UI payment callback alone must never authorize a Premium ID reservation or change.
- If the user does not renew before the 12-month term ends, the Premium ID entitlement expires and the profile's displayed Public User ID must automatically revert to that account's exact original six-digit numeric ID assigned at account creation. The original ID must remain permanently reserved to that same account while the Premium ID is active and after reversion; it must never be transferred to another user.
- Existing registry policy keeps every issued custom ID reserved to its owning account; expiry/reversion must not transfer the expired Premium ID to another account.
- Payment provider selection, payment verification/webhooks, annual renewal handling, expiry scheduling, and the server-side atomic reversion workflow are not implemented yet. Do not enable billing or Premium ID assignment until these controls are designed and tested.
- The permanently reserved value `123456` is excluded from Premium ID availability and remains governed by its separate reservation/security rule.

### Implementation status (development branch)
- A repository-only SQL setup script now defines automatic six-digit numeric initial ID assignment, permanent ID reservation, a protected original-ID record, free-change cooldown enforcement, and a private audit history.
- The profile data mapper reads the numeric `public_user_id` field, and the shared owner/visitor profile layout displays it separately from the username.
- Only the signed-in owner profile receives the `Change ID` action, rendered immediately beside that owner's ID. Visitor profiles show the public ID only; they never receive the change callback or button. The ID text itself is not interactive.
- The owner change dialog accepts 4–6 letters and/or numbers (normalized to lowercase) and calls the authenticated `change_public_user_id` RPC. The database remains authoritative for format, ownership, uniqueness, permanent reservations, and the six-month free-change cooldown.
- SVIP reset/50-point actions are not wired.
- SVIP point spending remains intentionally disabled until MEEi has an authoritative, server-managed points ledger and active-entitlement source. No client balance is trusted and no billing is enabled.
- The SQL script has not been applied to any Supabase project. It must first be tested in a disposable project with real Auth roles and database constraints.
- These implementation notes do not change the product rules above.

## Date of birth

- Once a user saves their date of birth, it is locked against ordinary self-service editing.
- A correction is permitted only after the user submits valid identity proof and the authorized review/verification process approves the request.
- Record approved changes in a protected server-side audit history.
- Apply privacy-by-design to identity proof: use a compliant verification flow, restrict access, and avoid retaining unnecessary document copies or sensitive data.

## Gender

- The profile offers exactly these options: Male, Female, Trans.
- Once a user saves gender, it is locked against ordinary self-service editing.
- A correction is permitted only after valid identity proof and authorized review/verification approval.
- Record approved changes in a protected server-side audit history.
- Handle identity proof with the same privacy and access safeguards as date-of-birth corrections.

## Security and implementation gates

- Enforce uniqueness, ID reservation, cooldowns, SVIP balance checks/deductions, and immutable-field change authorization on the server/database. Client-side checks are only for user experience.
- Make SVIP deductions and ID assignment/change atomic and idempotent to prevent double charges or duplicate IDs.
- Never treat a client-submitted flag or uploaded image alone as proof of identity verification.
- Do not collect or retain more identity data than the approved verification process requires.
- Do not apply database migrations to the live Supabase project without explicit owner approval.
- Implement and test these requirements in isolated development/test environments before enabling them in production.
