# MEEi User Profile — Review-Only SQL / RLS Proposal

**Status: design only — NOT a migration and NOT approved for production execution.**

This document records a safe data-model direction for the standard MEEi User Profile. It does not modify Supabase, create tables, change grants, or replace any existing policy. Do not paste this proposal into the production SQL Editor.

## 1. Verified current state

### Active app route

- The active Profile route is the inline `Profile` component in `App.tsx`; the separate `src/screens/UserProfileScreen.tsx` is not the active route.
- The current owner profile includes a top MEEi header, circular avatar, editable cover gallery, existing profile editor, settings, follow requests, media management, published posts, and account controls.
- Existing profile loading reads `profiles`, counts accepted follows, calls `get_profile_likes_count`, and loads signed media URLs from the existing `usay-media` bucket.
- Existing cover gallery is capped at three items and the live `profile_media.position` constraint is 0–2. Preserve this cap unless the product owner explicitly revises it.
- Existing own-profile content uses a horizontal `PublishedPostTile` list. It is not yet the required full landscape, vertical video list.
- Cover video playback is already implemented through `expo-video` and `CoverMediaSlide`; do not replace the existing media/storage path without a migration and regression plan.
- Other-profile Follow and Message paths already call the existing backend handlers. The own-profile screen is not a substitute for these public-profile actions.

### Locked standard profile content rules

- Ordinary accounts: POSTS only; POSTS contains mixed published posts and Reels in newest-first order. Do not expose a VIDEOS tab or the VIP marquee to ordinary accounts.
- Verified / approved Custom VIP accounts only: POSTS and VIDEOS tabs plus the continuous marquee.
- VIDEOS must be a playable, landscape 16:9 vertical list, with the existing approved maximum duration of 15 minutes.
- Keep the six standard-profile social links in this order: Facebook, Instagram, Snapchat, YouTube, TikTok, X. Email is not a social link.
- Keep the existing Creator Center / PRODUCT v6 kit's own frozen social specification separate. Do not alter the Creator Center kit.
- Do not invent Beans or Diamonds balances. No authoritative wallet ledger was verified in this profile audit.

### Live database inspection (read-only)

- `public.profiles` has no social URL columns and no six-digit Public User ID column.
- The live catalog inspection found no table, constraint, or callable function dedicated to a Public User ID / six-digit ID.
- Existing `public.profiles` SELECT policies allow the owner, public profiles, and accepted followers, with global-block filtering. There are duplicate/overlapping policy names in the current catalog; do not drop or rewrite them as part of this feature.
- The live schema contains `public.profile_media`, `public.follows`, `public.user_blocks`, and general `public.subscriptions`; none of these is a verified Beans/Diamonds ledger or a Public User ID source.
- Existing profile row visibility is broader than owner-only. Adding social URLs directly to `profiles` would expose them under the same row policy and broad column grants unless access is redesigned and verified.

## 2. Proposed social-link storage

Prefer a dedicated one-row-per-user relation rather than placing six URLs on `profiles`. This isolates optional external links from the existing profile row and makes it possible to apply an explicit visibility policy.

### Proposed relation shape (illustrative SQL only)

```sql
-- DESIGN ONLY. Do not execute in production.
create table public.profile_social_links (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  facebook_url text,
  instagram_url text,
  snapchat_url text,
  youtube_url text,
  tiktok_url text,
  x_url text,
  updated_at timestamptz not null default now()
);
```

Before implementation, settle and test the following:

1. Enable RLS on the relation.
2. Authenticated owner may SELECT, INSERT, UPDATE, and DELETE only their own row. UPDATE must have both owner `USING` and owner `WITH CHECK`; never permit changing `user_id`.
3. Authenticated visitors may SELECT links only when the target profile is visible under the same rules as the existing profile: public profile, or accepted follower of a private profile, and not blocked in either direction.
4. Pending follow requests must not expose private-profile social links.
5. Do not grant `anon` access unless a separately reviewed product requirement demands unauthenticated profile browsing. The current app's profile discovery path is authenticated.
6. Grant only the required table privileges after RLS is enabled. RLS is not a replacement for SQL privileges.
7. Validate each non-empty URL server-side as HTTPS and against the correct platform host allowlist. Reject `javascript:`, `data:`, arbitrary schemes, malformed URLs, credentials in URLs, and unexpected hosts. Do not rely only on client validation.
8. On open, re-validate the parsed URL and allowlisted host before calling the native URL opener.
9. Preserve empty values as NULL; do not create fake or placeholder links.
10. Do not change existing profile visibility policies to make this relation work. The new relation must independently enforce the required visibility and block rules.

### Social-link RLS test matrix

| Actor / target | Expected SELECT | Expected write |
|---|---|---|
| Owner / own row | Allow | Allow own row only |
| Authenticated visitor / public profile | Allow | Deny |
| Accepted follower / private profile | Allow | Deny |
| Pending follower / private profile | Deny | Deny |
| Non-follower / private profile | Deny | Deny |
| Either side of a global block | Deny | Deny |
| Unauthenticated / any profile | Deny by default | Deny |
| Owner attempts to change `user_id` | N/A | Deny |
| Visitor attempts INSERT / UPDATE / DELETE | N/A | Deny |
| Duplicate user row | N/A | Reject via primary key |
| Invalid scheme / disallowed host | N/A | Reject validation |

The exact SQL policy expression must be reviewed against the current definitions of `is_blocked_for_current_user`, follow status, schema exposure, and effective privileges before implementation. Do not copy a policy from another table without checking its semantics.

## 3. Proposed Public User ID storage and authority

No Public User ID table or function was found in the live Supabase catalog during this audit. A repository search also did not find a verified active ID implementation in the current app source. The previous branch-side ID foundation must not be treated as deployed until its exact SQL and target environment are reconciled.

### Required rules

- Standard Public User ID: exactly six numeric digits.
- `123456` is reserved and must never be assigned.
- The owner sees the Change ID action; visitors see the ID only.
- Tapping the ID itself must not open an edit flow.
- Change ID is limited to once per six months, enforced server-side using trusted timestamps.
- Premium custom ID is a separate optional entitlement: 4–6 alphanumeric characters (examples such as `1234`, `12345`, `ABCD`, `ABCDEF`). It must not replace or weaken the six-digit base Public User ID.
- Custom ID entitlement and any paid status must come from trusted server-side records; never accept a client-provided Premium/VIP flag as authorization.
- All ID allocation and changes must be atomic and protected by database uniqueness. A client must not choose or directly write another user's ID.

### Proposed relation shape (illustrative SQL only)

```sql
-- DESIGN ONLY. Do not execute in production.
create table public.user_public_ids (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  public_id varchar(6) not null unique,
  custom_id varchar(6),
  assigned_at timestamptz not null default now(),
  last_changed_at timestamptz not null default now(),
  constraint user_public_ids_six_digits
    check (public_id ~ '^[0-9]{6}$' and public_id <> '123456'),
  constraint user_public_ids_custom_format
    check (custom_id is null or custom_id ~ '^[A-Za-z0-9]{4,6}$')
);
-- A separate unique index on lower(custom_id) WHERE custom_id IS NOT NULL
-- is required for case-insensitive custom-ID uniqueness.
```

This shape is a starting point, not a final schema. Before implementation, decide how existing users receive IDs, how collisions are retried, how reserved values are managed, and how ID history/audit is retained. Prefer a private-schema allocation/change function or an equally constrained server-side transaction. If SECURITY DEFINER is required, pin `search_path`, check `auth.uid()` inside the function, keep it outside the exposed schema where practical, and explicitly revoke default PUBLIC execute privileges. Do not create a broadly callable SECURITY DEFINER endpoint.

Direct client INSERT / UPDATE / DELETE on the ID relation should be denied. The app should use a narrowly scoped authenticated RPC for a permitted owner change; the function must independently verify identity, six-month cooldown, reserved IDs, uniqueness, and any premium entitlement. The ID shown publicly should be read-only to visitors.

### Public ID security test matrix

| Test | Expected result |
|---|---|
| New account allocation | Server assigns one unique six-digit numeric ID |
| Allocation collision | Atomic retry; never duplicate |
| Attempt to allocate `123456` | Reject |
| Five digits, seven digits, letters in base ID | Reject |
| Owner reads own ID | Allow |
| Visitor reads visible profile ID | Allow |
| Visitor reads private profile ID | Follow the same approved profile visibility rule |
| Either side of global block reads ID | Deny |
| Client direct INSERT / UPDATE / DELETE | Deny |
| User changes another account's ID | Deny |
| Owner changes before six months | Deny |
| Owner changes at/after six months | Allow only through server RPC |
| Client alters cooldown timestamp | Deny |
| Duplicate base ID | Reject by unique constraint |
| Custom ID shorter than 4 / longer than 6 / invalid character | Reject |
| Custom ID duplicate with different letter case | Reject |
| Non-entitled user requests custom ID | Deny |
| Client submits forged Premium/VIP flag | Ignore / deny |
| Concurrent ID changes | One atomic winner; no duplicate or cooldown bypass |

## 4. Profile integration boundaries

The UI integration should remain a separate, later branch-only implementation step:

- Keep the existing profile editor, country, privacy, activity, account/business details, settings, block/report, follow requests, and all media upload/remove behavior.
- Keep existing signed URL behavior and `usay-media` storage objects.
- Replace only the profile presentation layer after an adapter and regression plan are reviewed; do not remove the existing working backend handlers.
- Owner and visitor profile modes must share a single verified data contract, but owner-only controls must never render in visitor mode.
- Use real follow/message handlers for visitor mode; never use prototype local-only toggles.
- Normal accounts show POSTS only. Only approved Verified / Custom VIP accounts receive POSTS + VIDEOS and the marquee.
- Do not display Beans or Diamonds as zero unless the trusted ledger confirms a real zero balance.
- Do not touch Creator Center, its seven screens, navigation, styling, source kit, or PRODUCT v6 social configuration.

## 5. Required integration test matrix

- Existing account can load profile after upgrade without losing display name, username, bio, website, country, privacy, activity, or business details.
- Existing avatar, cover media, and featured media still load from signed `usay-media` URLs.
- Upload, replace, remove, and reorder media preserve the current three-item cover limit and existing `profile_media` constraints.
- Public visitor sees only permitted profile fields and permitted posts.
- Private visitor sees locked state until follow is accepted; pending requests do not reveal private content or social links.
- Follow, cancel request, accept request, block, unblock, and Message preserve their existing server-backed behavior.
- Ordinary profile has POSTS only; verified / approved Custom VIP profile has POSTS and VIDEOS plus marquee.
- POSTS combines eligible Reels and posts newest-first.
- VIDEOS plays real video in 16:9 landscape layout and enforces the approved 15-minute maximum.
- Each social link opens only its matching approved HTTPS platform host.
- Public ID is displayed as text only; only owner receives the Change ID control.
- ID cooldown and entitlement checks are enforced by the database/server, not UI state.
- No fake wallet values; Beans/Diamonds remain unavailable until authoritative ledger integration is approved.
- Creator Center screenshots, navigation, component hashes, and behavior remain unchanged.
- TypeScript, unit/security tests, Android build, and real-device regressions pass before declaring completion.

## 6. Explicit non-actions / approval gate

- No production SQL, migration, DDL, DML, grants, policies, RPCs, triggers, storage changes, or data changes have been executed for this proposal.
- No production database changes are authorized by this document.
- No app code or UI was changed by this proposal.
- PR #40 remains Draft / Open / Unmerged.
- Do not merge or deploy this design without a separate explicit approval after review.
