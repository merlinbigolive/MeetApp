# MEEi Account Identity and Profile Rules

This document records the approved product rules for usernames, numeric User IDs, date of birth, and gender. These are product requirements; they are not evidence that the corresponding application flows or database controls are already implemented.

## Username

- Usernames are stored and displayed in lowercase.
- Allowed characters: lowercase letters, numbers, comma (,), period/dot (.), underscore (_), and forward slash (/).
- Do not allow @ or # as part of the stored username.
- Usernames must be unique after lowercase normalization.
- Reserved official MEEi, country-account, Live House, and moderation identities remain protected from ordinary users.
- Any route or deep link that contains a username must safely encode punctuation, especially slash, rather than treating it as a path separator.

## Public User ID

- Assign every new account a unique six-digit numeric Public User ID.
- The value `123456` is permanently reserved and must never be assigned.
- Preserve each account's original six-digit numeric ID permanently; it remains reserved to that same account and is never recycled, including after account deletion.
- A Premium-eligible user may request a custom Public User ID containing 4–6 alphanumeric characters. The selected value must be unique and must pass server-side validation.
- Do not expose custom-ID selection or ID-change controls to users who do not have the required active entitlement.
- Direct client writes to the current or original Public User ID are forbidden. All future changes must use an explicitly approved, secure server-side workflow.
- Reserve a candidate ID atomically before applying it, so concurrent requests cannot assign the same value.
- Keep an auditable server-side history of every ID change, including previous value, new value, method, actor, timestamp, entitlement check, and any approved payment/points transaction reference.
- Do not enable ID changes, billing, points deductions, or expiry/reversion behaviour until their server-side workflows and tests have been separately reviewed and approved.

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

- Enforce uniqueness, permanent reservation, entitlement checks, and immutable-field change authorization on the server/database. Client-side checks are only for user experience.
- Make ID reservation and any future ID-change workflow atomic and idempotent to prevent duplicate IDs or repeated transactions.
- Never treat a client-submitted flag or uploaded image alone as proof of identity verification.
- Do not collect or retain more identity data than the approved verification process requires.
- Do not apply database migrations to the live Supabase project without explicit owner approval.
- Implement and test these requirements in isolated development/test environments before enabling them in production.
