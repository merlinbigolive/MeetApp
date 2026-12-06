# MEEi Profile Persistence Audit

Date: 2026-12-06  
Branch: `feature/meei-product-v6-profile-integration`  
Scope: read-only source and repository SQL review. No app code, database, storage objects, or production settings were changed.

## Executive result

The active Profile in `App.tsx` is connected to Supabase for core profile fields and profile media. It is not yet a complete implementation of the locked MEEi profile specification. The findings below are source-level observations, not proof that the same SQL/policies are currently deployed in the linked Supabase project.

## Field-by-field persistence

| Profile data | Load path | Save path | Audit result |
|---|---|---|---|
| Display name | `profiles.display_name` | `saveProfile` updates `profiles.display_name` | Connected |
| Username | `profiles.username` | Normalized and updated in `saveProfile` | Connected; reserved-name protection is currently client-side in this flow and must also be enforced server-side |
| Bio | `profiles.bio` | Trimmed and updated; 300-character client limit | Connected |
| Website | `profiles.website_url` | Updated; URL format checked in client | Connected |
| Occupation | `profiles.profession_category` | Updated | Connected |
| Activity status | `profiles.activity_status` | Lowercase value updated | Connected |
| Account privacy | `profiles.is_private` | Updated | Connected; verify deployed policies and all read paths enforce private-account visibility |
| Account type | `profiles.account_type` | Updated | Connected |
| Business name/category/description | Matching `profiles.business_*` columns | Updated for business accounts; cleared when switched to personal | Connected |
| Home country code/name | `profiles.country_code`, `country_name` | Updated by profile save; device locale is also written when no saved country exists | Connected |
| Avatar | `profile_media` row with kind `avatar`; signed URL from `usay-media` | Uploads object, signs preview, upserts row | Connected |
| Cover gallery | `profile_media` rows with kind `cover` | Upload/upsert/delete/reorder | Connected, but current cap is 3 |
| Featured media | `profile_media` rows with kind `post` | Upload/upsert/delete/reorder | Connected, but this is a separate featured-media gallery, not the published Posts feed |
| Published posts/videos | `posts` rows and signed media URLs | Created through the publishing flow, not `saveProfile` | Separate content persistence path |
| Facebook / Instagram / Snapchat / YouTube links | No matching fields or references found in active `App.tsx` profile flow | No edit/save controls found | Missing from this active profile flow |

## Confirmed gaps against the locked profile requirements

1. **Social links:** Facebook, Instagram, Snapchat, and YouTube fields are not present in the active profile type, profile load query, edit form, save payload, or profile display code found in `App.tsx`.
2. **Cover carousel count:** Active UI and upload logic cap covers at 3. The `profile_media` setup SQL constrains `position` to 0–2. The locked target is up to 4 photos/videos.
3. **Profile media limits:** The current profile-media picker sets a 60-second video maximum and rejects videos above 50 MB when file size is available. This does not match the separately specified upload targets of 720p/100 MB and 1080p/200 MB; the correct per-media policy must be explicitly defined before changing it.
4. **Featured media naming:** The `post` kind in `profile_media` is rendered as “Featured media” and is not the same data as the published `posts` collection. Keep these concepts distinct during future integration.
5. **Server-side validation:** Username reservation, display-name/bio/business field lengths, and website format are checked in the client save function. Equivalent authoritative validation and uniqueness/race handling must be confirmed or added server-side before launch.
6. **Save lifecycle:** `saveProfile` updates the row and checks the returned error, but the inspected function does not request the saved row back or reconcile canonical server values. Add a guarded saving state and server-returned reconciliation in a future implementation without changing the current visual design.
7. **Database policy verification:** The repository's initial `schema.sql` defines a broad owner-row `profiles_update_self` policy. A row-level policy alone does not restrict which columns an authenticated owner may update. Confirm the actual deployed policies and protect any server-owned fields with column privileges, triggers, or trusted server-side paths as appropriate. This source file is not proof of the current live database policy.
8. **Media lifecycle:** The upload path cleans up the new object when signing or row upsert fails, and removes the previous object after a successful replacement. Delete/reorder spans multiple requests and can partially complete if a later reorder request fails; add a server-atomic operation or recovery/reconciliation plan before treating gallery mutation as fully transactional.
9. **Authentication lifecycle:** The profile loader obtains the current session once on mount. Review account switching/session changes to ensure the displayed profile is reloaded for the new authenticated user and old user's state is cleared before rendering.

## Security and data-integrity checks still required

- Confirm live RLS and storage policies for owner-only writes, private-profile reads, and approved-follower access.
- Test that one authenticated user cannot read, overwrite, delete, or attach another user's media object.
- Enforce username uniqueness/reserved-name policy server-side, including concurrent username claims.
- Restrict updates to user-editable profile columns; prevent client writes to moderation, verification, entitlement, role, or other server-owned fields.
- Test media upload failure, signed-URL failure, database upsert failure, replacement cleanup, delete failure, and reorder interruption.
- Verify all public-profile, search, feed, inbox, live, and creator screens respect private-profile visibility consistently.

## Safe next implementation sequence

1. Preserve the existing Profile layout and styles.
2. Confirm the actual deployed schema and RLS/storage policies using read-only inspection.
3. Design a backward-compatible migration proposal for the four social-link fields and the fourth cover position; do not apply it without separate approval.
4. Add server-side validation and tests for profile fields and media ownership.
5. Implement and test profile reload/clear behavior on auth-user changes.
6. Update the media limits only after the product's exact profile-carousel and published-video policies are reconciled.
7. Run TypeScript, automated tests, security tests, Expo export, and an Android build; do not claim device verification until tested on a device.

## Explicit non-actions

- No production SQL or Supabase migration was executed.
- No production row, RLS policy, storage bucket, or media object was changed.
- No Profile UI, layout, colour, spacing, typography, button, or animation was changed.
- No Creator Center or payout logic was changed.


## Live Supabase inspection — read-only (2026-12-06)

The linked MEEi Supabase project was inspected using metadata queries and SELECT-only SQL. No writes, DDL, policy changes, or data edits were executed.

- The live `public.profiles` table has RLS enabled and contains the core fields listed above, including account type, business fields, country, and username metadata. It has no Facebook, Instagram, Snapchat, or YouTube columns.
- The live `public.profile_media` table has RLS enabled. Its `position` constraint is 0–2, confirming the current maximum of three positions; allowed kinds are avatar, cover, and post.
- Live profile/media read policies include private-profile visibility checks and block checks. Media insert/update policies constrain the row to `auth.uid()` and require the storage path's first folder to match that user. A self-delete policy is present.
- The live profile table has duplicate/overlapping owner-update policies (`profiles_update_own` and `profiles_update_self`), both limiting the row to `auth.uid() = id`. This protects row ownership but not individual columns.
- Live grants are broader than least privilege: both `anon` and `authenticated` have table-level `DELETE`, `TRUNCATE`, `INSERT`, `UPDATE`, and other privileges on `public.profiles`; column-level privileges also include broad updates. RLS does not protect against `TRUNCATE`. The absence of an anon RLS policy is not a substitute for revoking unnecessary grants.
- The live username trigger validates/normalizes username format and checks reserved usernames. Its inspected function does not itself implement a username-change cooldown or set `username_changed_at`.
- The live profile table contains server-meaningful fields such as `display_font`, `created_at`, and `username_changed_at`; broad owner update grants mean these are not currently protected at the column-privilege layer.

### Required security follow-up before launch

Treat the broad profile grants as a high-priority security-hardening item. In a reviewed migration proposal, revoke unnecessary privileges from `anon` and `authenticated`, then grant only the exact operations/columns needed by the app. In particular, revoke `TRUNCATE` from client roles and restrict profile updates to user-editable columns; preserve owner-row RLS and existing private/block visibility rules. Check all dependent onboarding flows before changing insert grants. Add tests proving clients cannot change server-owned timestamps, display font/role/verification fields, or truncate/delete other users' data.

These findings are live metadata/privilege observations, not a penetration test. No privilege changes were made because production DDL was not authorized.


## Supabase security advisor snapshot — read-only (2026-12-06)

The project's security checks returned:
- Leaked-password protection is disabled in Supabase Auth. Enable it after reviewing the Auth settings and testing the expected sign-in UX.
- 38 `SECURITY DEFINER` functions are executable by `authenticated`. This is a linter warning requiring a function-by-function review, not a reason to revoke all functions indiscriminately. Three profile-related functions were inspected: `get_profile_follow_counts`, `get_profile_likes_count`, and `get_profile_post_engagement`. Each checks `auth.uid()` and applies private-profile/block visibility conditions before returning counts or engagement data.
- Do not change function grants until every app call site and intended client workflow is mapped. Keep explicit authorization checks and a fixed safe `search_path` on any SECURITY DEFINER function that remains exposed.

This is a point-in-time advisor result, not a completed security audit.
