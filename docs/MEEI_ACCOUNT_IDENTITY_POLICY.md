# MEEi Account Identity and Profile Rules

This document records the approved product rules for usernames, numeric User IDs, date of birth, and gender. These are product requirements; they are not evidence that the corresponding application flows or database controls are already implemented.

## Username

- Usernames are stored and displayed in lowercase.
- Allowed characters: lowercase letters, numbers, comma (,), period/dot (.), underscore (_), and forward slash (/).
- Do not allow @ or # as part of the stored username.
- Usernames must be unique after lowercase normalization.
- Reserved official MEEi, country-account, Live House, and moderation identities remain protected from ordinary users.
- Any route or deep link that contains a username must safely encode punctuation, especially slash, rather than treating it as a path separator.

## Numeric User ID

- Assign every new account a unique seven-digit numeric User ID.
- A user may request one free ID change every six months.
- A user may instead use SVIP Points for unlimited ID resets/changes, at a cost of 50 SVIP Points per successful SVIP action.
- SVIP actions are not subject to the six-month waiting period.
- An SVIP reset restores the exact original seven-digit numeric ID assigned when the account was first created; it does not generate an arbitrary replacement ID.
- The original ID must remain permanently reserved to that same account and must never be assigned to another user.
- Any newly selected ID must be seven digits, unique, and reserved atomically on the server.
- Keep an auditable server-side history of ID changes, including method, timestamp, and SVIP deduction where applicable.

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
