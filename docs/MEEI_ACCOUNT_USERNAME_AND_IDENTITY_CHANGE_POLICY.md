# MEEi Account Username and Identity Change Policy

**Status:** Founder-approved product requirements; documentation only, not implemented or activated.
**Repository branch:** `feature/premium-ludo-chess-games`

## 1. Username save-time confirmation

Whenever a user sets/saves a username, show a clear confirmation popup before committing the change. The popup must explain:

- A normal username change is allowed only once in every six-month period.
- The user can change their username unlimited times by using SVIP Points, at a cost of **50 SVIP Points for each successful SVIP-enabled username change**.
- The user must understand these limits before confirming the save.

Suggested popup copy:

**Username change policy**
"Your username can normally be changed only once every 6 months. You can change it unlimited times using SVIP Points, with 50 SVIP Points deducted for each successful change. Please confirm before saving."

The normal six-month limit and the SVIP Points route must be enforced consistently by the authoritative backend, not only by client-side UI. The founder-approved SVIP price is 50 points per successful username change. Debit must be atomic, server-authoritative, idempotent, and auditable; failed or rejected username changes must not consume points. The SVIP route bypasses the six-month cooldown, but does not bypass username validation, uniqueness, or reserved-name rules.

## 2. Date of birth save-time confirmation

When a user enters a date of birth and taps Save, show a confirmation popup before saving. It must clearly explain:

- Once saved, the date of birth cannot be changed again through ordinary profile editing.
- A correction is possible only by submitting valid identity proof and completing the required verification/approval process.

Suggested popup copy:

**Date of birth confirmation**
"Please check your date of birth carefully. Once saved, it cannot be changed again unless you submit valid ID proof and your correction is verified and approved."

## 3. Gender save-time confirmation

When a user selects a gender and taps Save, show a confirmation popup before saving. It must clearly explain:

- Once saved, gender cannot be changed again through ordinary profile editing.
- A correction is possible only by submitting valid identity proof and completing the required verification/approval process.

Suggested popup copy:

**Gender confirmation**
"Please confirm your gender carefully. Once saved, it cannot be changed again unless you submit valid ID proof and your correction is verified and approved."

## 4. Verification and enforcement requirements

- Valid identity proof must be submitted for any requested date-of-birth or gender correction.
- Changes must remain pending until the authorized verification/review process approves them.
- Do not allow client-side bypasses of the username cooldown, DOB lock, or gender lock.
- Record relevant change requests, prior/new values, verification evidence reference, reviewer, decision, and timestamps in an auditable manner, with appropriate privacy and access controls.
- A denied or pending identity correction must not silently update the account's DOB or gender.
- The following identity documents are founder-approved supported document types for DOB/gender correction requests: **Aadhaar Card, Passport, Driving Licence, and Voter ID Card**.
- Reviewers must verify that the submitted document is authentic, legible, belongs to the account holder, and supports the specific requested correction. Approval is not automatic merely because a supported document was uploaded.
- Collect and retain identity-document data only through a secure, access-controlled verification flow with an approved privacy, retention, and deletion policy. Do not expose document images or sensitive ID numbers publicly or in ordinary profile views.

## 5. Explicitly not specified / not authorized

- The founder has approved a price of **50 SVIP Points per successful username change**. Do not alter this price without explicit approval.
- This document does not authorize production database migrations, enabling identity-document collection, changing production account data, or deploying/activating these rules.
- Implement only after source review, tests, and the founder's normal release approval.
