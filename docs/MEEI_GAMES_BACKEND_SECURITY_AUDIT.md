# MEEi Games Backend Security & Integration Audit

**Audit date:** 2026-12-03  
**Source PR:** [#16 — premium Ludo and Chess games](https://github.com/merlinbigolive/MeetApp/pull/16)  
**Source branch:** `feature/premium-ludo-chess-games`  
**Working branch:** `feature/meei-games-livehouse-integration`  
**Status:** Audit only. No game code merged, no migration applied, no Edge Function deployed, and no production Supabase settings changed.

## Executive decision

Do **not** merge PR #16 wholesale. Its diff combines the Games work with unrelated profile, navigation, Google OAuth, and authentication changes, and it is based on `feature/public-long-videos-page` rather than the current MEEi premium-profile branch. Reuse only reviewed, isolated components and backend pieces.

The existing Games backend drafts now include a server-side Ludo engine, a server-side Chess engine using `chess.js`, matchmaking/chat/marquee Edge Functions, and a mobile room client. This is an integration candidate, not a verified playable service: the SQL and Edge Functions are still drafts, no production backend has been deployed, and CI/runtime tests for the current branch have not yet been observed.

## Findings

### 1. PR isolation and auth protection — BLOCKER

- PR #16 is a draft and is not merged.
- Its App.tsx diff includes `startGoogleOAuthSignIn`, a new Google sign-in flow, and changes to profile, settings, and navigation alongside the Games import.
- The PR base is `feature/public-long-videos-page`, not `feature/meei-premium-profile-rebuild`.
- Do not cherry-pick its App.tsx or merge the PR/base branch wholesale. Do not port its auth, OAuth, profile, or unrelated navigation edits as part of Games integration.
- Keep the current authentication implementation unchanged.

### 2. Matchmaking and text-chat SQL — PROMISING, NEEDS VALIDATION

Positive controls found in `supabase_games_multiplayer_draft.sql`:

- Private game tables have RLS enabled; the private schema is revoked from `anon` and `authenticated`.
- Service-role-only RPC execution grants are explicit.
- SECURITY DEFINER functions pin `search_path` to `pg_catalog, public, private`.
- Queue/match creation uses advisory transaction locks and row locks, checks stale queue tickets, and enforces four Ludo seats / two Chess seats.
- Chat verifies active room membership, loads the sender username from `public.profiles`, limits message length, and rate-limits sends.
- Matchmaking gender is voluntary and private; it is not read from public profile data.

Required before adoption:

- Run the SQL against a disposable local/test database, not production, and test function ownership, grants, RLS, transaction rollback, concurrent queue claims, duplicate tickets, and active-room uniqueness.
- Review every SECURITY DEFINER function and all table/sequence grants with the exact deployed role model.
- Add schema constraints for all state invariants that can be enforced in PostgreSQL.
- Confirm that RPC callers always pass the authenticated user ID obtained by server-side JWT verification; never accept an actor ID from request JSON.

### 3. Server-authoritative game engine — IMPLEMENTED IN DRAFT, NOT YET VERIFIED

The isolated branch now contains `game-ludo.mjs` and `game-chess.ts`. The `games-action` Edge Function verifies the caller, reads the canonical room snapshot, applies server-side rules, and submits the resulting state through the service-role-only `games_apply_action` RPC. The SQL RPC locks the room row and checks membership, active status, and `state_version` before storing the move. The database RPC itself trusts the server-supplied `p_next_state`; therefore, its execute grant must remain service-role-only and the Edge Function must remain the only application path.

Before online games can be enabled, verify these server-authoritative operations end to end:

- Creating and retrieving a canonical room snapshot with a state version.
- Ludo server dice generation, turn ownership, blockade/safe-square/capture rules, home entry, extra turns, finish conditions, and winner calculation.
- Chess legal-move validation, check/checkmate, castling, en passant, explicit promotion, stalemate, and automatic draw conditions; resign/draw-offer behavior remains to be specified if required.
- Atomic state-version checks to reject stale/replayed moves, including concurrent actions.
- Realtime notifications as hints only; clients must reload canonical server state.
- Room membership checks for every read/write and reconnection path.
- Regression tests and a real Deno/Node CI run on this exact branch; the current tests are not yet confirmed passing.

Clients must never choose authoritative dice values, declare legal moves, set the winner, or submit an authoritative resulting board.

### 4. Edge Function authentication — GATEWAY CHECK ENABLED, STILL REVIEW BEFORE DEPLOYMENT

The isolated branch sets `verify_jwt = true` for all four Games Edge Functions in `supabase/config.toml`; each handler also calls Supabase Auth `getUser(jwt)` and derives the actor ID from the verified user. This is the intended user-only function pattern for this draft. Confirm the deployed project uses this exact configuration and keep service-role keys server-side.

Also:
- Keep the service-role key server-side only.
- Do not return private gender or opponent-history fields to clients.
- Replace wildcard CORS with the actual trusted web origins if browser clients are supported; native Android calls do not need a wildcard browser origin.
- Add request-size limits, structured validation, abuse throttles, and safe error responses.

### 5. Games marquee admin authorization — FAIL-CLOSED, ACTIVATION BLOCKED

The isolated Edge Function admin check returns false for every caller, and the draft SQL rejects admin writes. This intentionally prevents legacy `meei_role=admin/super_admin` metadata from authorizing the Games admin panel.

Before enabling admin actions, implement and verify the protected MEEi role-assignment model:
- `main_admin` has global authority.
- `country_admin` is scoped to assigned ISO country codes.
- A legacy `admin` claim must not automatically become `main_admin`.
- Every admin action needs an audit record and server-side authorization; no role may be inferred from client-editable user metadata.

The admin panel is not wired into the app navigation and must remain unavailable until these controls are complete.

### 6. Birthday marquee privacy

The draft stores month/day only, validates the calendar date, stores an IANA time zone, and filters to opted-in users. The feed does not need to expose a full birth date or birth year.

Before enabling:
- Verify timezone edge cases and Feb 29 behavior.
- Confirm only the public username and approved country flag are exposed.
- Confirm users can withdraw consent and remove their birthday record.
- Test feed output to ensure no private birthday settings leak.

### 7. Mobile integration — WIRED TO DRAFT ENDPOINTS, NOT LIVE

`App.tsx` now routes the Games tab to `GamesScreen` and opens `GamesMultiplayerRoom` for Ludo/Chess. The room client invokes the matchmaking, action, and chat Edge Functions and reloads canonical snapshots. It does not implement local dice or local authoritative Chess moves. The lobby explicitly says online matches require backend activation.

Matchmaking preferences and birthday ticker controls are marked **Coming soon** in the lobby so users are not sent into settings that cannot yet save. The admin panel remains unwired. Do not present the online game as active until the SQL drafts and Edge Functions have been deployed through a separately approved process and the integration tests pass.

## Implementation order

1. Preserve this audit and keep the Games-only changes isolated from PR #27 and all locked authentication/opening-screen work.
2. Verify the Ludo and Chess engines and Edge Function contracts with real CI results.
3. Run SQL, RLS/grant, concurrency, transaction rollback, matchmaking, room-membership, chat-rate-limit, and reconnect tests on a disposable PostgreSQL project.
4. Reconcile marquee authorization with MEEi `main_admin` / `country_admin` RBAC before enabling admin controls.
5. Finish Android typecheck/build verification without changing locked authentication or opening-screen code.
6. Review the isolated Draft PR; merging and production deployment remain separate explicit approval gates.

## Evidence references

- [PR #16](https://github.com/merlinbigolive/MeetApp/pull/16)
- [GamesScreen.tsx](https://github.com/merlinbigolive/MeetApp/blob/feature/premium-ludo-chess-games/GamesScreen.tsx)
- [Multiplayer SQL draft](https://github.com/merlinbigolive/MeetApp/blob/feature/premium-ludo-chess-games/supabase_games_multiplayer_draft.sql)
- [Marquee SQL draft](https://github.com/merlinbigolive/MeetApp/blob/feature/premium-ludo-chess-games/supabase_games_marquee_draft.sql)
- [Games matchmaking Edge Function](https://github.com/merlinbigolive/MeetApp/blob/feature/premium-ludo-chess-games/supabase/functions/games-matchmaking/index.ts)
- [Games chat Edge Function](https://github.com/merlinbigolive/MeetApp/blob/feature/premium-ludo-chess-games/supabase/functions/games-chat/index.ts)
- [Games marquee Edge Function](https://github.com/merlinbigolive/MeetApp/blob/feature/premium-ludo-chess-games/supabase/functions/games-marquee/index.ts)
- [MEEi identity verification/RBAC blueprint](https://github.com/merlinbigolive/MeetApp/blob/b23795c7fe3692fa484842041bdb0faf67f7c2eb/docs/MEEI_IDENTITY_VERIFICATION_BACKEND_BLUEPRINT.md)
- [Supabase Securing Edge Functions](https://supabase.com/docs/guides/functions/auth)
- [Supabase Authorization headers](https://supabase.com/docs/guides/functions/auth-headers)


## Recovery and isolated integration update — 2026-12-04

The previously supplied Gemini Games artifacts were recovered from the existing `work/meei-games-only-integration` branch and copied into this isolated working branch. The current branch now contains the SQL drafts, server-side Ludo engine, four Games Edge Function drafts, shared matchmaking/marquee helpers, mobile room/settings components, and unit/contract/PostgreSQL integration tests. The architecture and birthday/admin-marquee notes are preserved here as well.

The Games tab and room component are now connected in `App.tsx`, but the lobby clearly states that online matches require backend activation. The Birthday ticker and Matchmaking preferences controls are marked Coming soon until their draft backend functions and SQL are deployed and verified. The original MEEi opening and Google authentication code were not changed. The Games Edge Function entries in `supabase/config.toml` use gateway JWT verification (`verify_jwt = true`) in addition to the handlers' explicit Supabase Auth user check.

Still blocking activation:
- Matchmaking candidate selection now always includes the authenticated caller's waiting ticket, then fills the remaining candidate slots with the oldest other waiters. This prevents a caller outside the first 16 queue entries from being silently starved; the atomic SQL match-claim still decides the winner.
- Games marquee admin actions are now explicitly fail-closed in both the Edge Function and draft SQL; legacy `meei_role=admin/super_admin` metadata cannot authorize them. Re-enable only after the protected assignment schema and country-scope checks are implemented and tested.
- Replace the Games marquee legacy `meei_role=admin/super_admin` authorization with the protected MEEi role-assignment model (`main_admin` and country-scoped `country_admin`) before enabling admin actions.
- Review CORS, request-size limits, and error/abuse handling on all four Edge Functions.
- Verify all SQL drafts against a disposable PostgreSQL database, including concurrency and transaction rollback.
- Continue validating the mobile API contracts against SQL RPC return shapes and current app navigation.
- Validate explicit Chess promotion choices and all engine edge cases with real Deno/Node CI.
- Obtain a real CI run and Android build from this exact branch before calling the integration verified.

No migration has been applied to Supabase, no Edge Function has been deployed, and no production data or auth configuration has been changed.


## Verification update — 2026-12-04

This section supersedes the earlier statements above that CI and PostgreSQL validation had not yet been observed.

- Verified isolated branch commit: `ca504f0dd54dbecc624b6de4ce67962570325335`.
- GitHub Actions run #79 completed successfully: Node suite **67 passed, 0 failed, 0 skipped**; this includes the disposable PostgreSQL integration suites for matchmaking, room runtime/Realtime, chat, birthday privacy, and fail-closed marquee administration.
- Deno Chess engine suite: **10 passed, 0 failed**, including castling on both sides, en passant, explicit promotion, threefold repetition, checkmate, stalemate, fifty-move draw, and insufficient material.
- CI PostgreSQL uses a temporary PostgreSQL 16 service container. No production Supabase database was connected or modified.
- Matchmaking SQL now rejects a user holding waiting tickets in both Ludo and Chess; same-game retries remain idempotent. The Edge Function returns a clear queue/game conflict.
- The two earlier Node contract-test failures were stale assertions after extracting Chess rules into a shared module and a regex-order assumption; those assertions were aligned with the actual implementation.
- The Chess checkmate test FEN was corrected because the earlier fixture omitted the black queen from d8.
- Deno CI now uses automatic npm dependency installation for the pinned `chess.js@1.4.0` import.

Still not authorized or completed:
- PR #28 remains Draft/Open and unmerged.
- No Supabase production migration has been applied and no Games Edge Function has been deployed.
- No Gmail/Google OAuth, opening screen, or production authentication code was changed.
- No Android APK/build verification has been performed for this isolated branch.
- CORS allow-origin policy, request-size limits, broader abuse throttling, and the protected MEEi `main_admin` / country-scoped `country_admin` role-assignment model remain review/implementation gates before activation.


## Verification update — 2026-12-04 (request hardening and app checks)

- Run #91 completed successfully on isolated branch commit `404622bff7a82b3dc5e1e93e71e469f612d3028c`: **72 Node/PostgreSQL tests passed, 0 failed** and **10 Deno Chess engine tests passed**.
- Run #95 completed successfully on commit `cda18d2f1cd26897f47b4dc3855b084cf210d6ed`, including the Expo/React Native app TypeScript check (`npx tsc --noEmit`).
- Added a shared 16 KiB bounded JSON reader to all four Games Edge Functions. It enforces the limit against both declared Content-Length and streamed bytes, rejects malformed/non-object JSON, and returns explicit 400/413 responses. Five Node tests cover these cases.
- Games room snapshot/chat fallback polling and waiting-queue retry intervals were reduced from approximately 1.8/2.2 seconds to 5 seconds. Realtime broadcast notifications still trigger immediate canonical snapshot refreshes; polling remains a fallback.
- Added server-side enforcement of the approved Games chat emoji set: `😁😍🥳🤪😡🤬🧐👋`. Unapproved pictographs, flags, skin-tone modifiers, and keycap emoji are rejected. Unit tests cover allowed emoji, rejected emoji, and ordinary text/numbers.
- Added Deno type-checking of all four Games Edge Functions to CI. The first type-check exposed a dynamic Supabase RPC client typing issue and a missing JSDoc input property in the matchmaking selector; both were corrected. CI runs #108 and #109 then completed successfully on commit `a08844f9f08b1c4afd9d2ec58a4313071ab42ee1`: **75 Node/PostgreSQL tests passed, 0 failed**, **10 Deno Chess tests passed**, and Deno type-checking passed for all four Games Edge Functions.

Remaining activation gates:
- Broader abuse throttling for matchmaking and game actions is still required; the existing chat limit is five messages per sender per ten seconds.
- Wildcard CORS remains in the draft endpoints. This does not replace JWT authentication; before adding browser clients, configure an explicit trusted-origin allowlist. Native Android calls do not rely on browser CORS.
- The protected `main_admin` / country-scoped `country_admin` assignment model is not implemented; marquee administration stays fail-closed.
- Android build/APK verification has not been performed on this isolated branch.
- PR #28 remains Draft/Open/unmerged. No production Supabase migration, Edge Function deployment, Gmail/OAuth change, or opening-screen change has been performed.


## Verification update — 2026-12-04 (commit 27dafa0)

This update supersedes earlier statements in this document that described the latest Games CI as pending or the settings UI as Coming soon.

- Current isolated branch head at review: `27dafa00f351a7f355670029c47a1c5537436609`.
- GitHub Actions run **#191** (run ID `47258749483`) completed with conclusion **success**. Every job step passed: dependency install, React Native/Games TypeScript validation, disposable PostgreSQL policy/engine integration suite, Deno type-check of all four Games Edge Functions, and authoritative Chess engine tests.
- The newly added admin-marquee and service-role-only birthday/matchmaking RPC permission assertions are included in the passing Games test workflow.
- The Games lobby now exposes Birthday and Matchmaking settings and connects them to the draft Edge Function actions. This is code/UI wiring only: the SQL remains a draft and the Edge Functions are not deployed, so these settings are not live in production until separately reviewed and activated.
- The admin marquee remains unavailable: the Edge Function and SQL authorization checks deliberately deny all admin actions until the protected `main_admin` / country-scoped `country_admin` role assignment and audit authorization are implemented and verified.
- Browser CORS uses the exact `GAMES_ALLOWED_ORIGIN` allowlist; when unset, no browser origin is allowed. Native Android requests do not require browser CORS.
- Expected PostgreSQL error log entries during CI are negative assertions (for example, permission denied, non-member access, invalid player sets, and rate limits); the overall workflow completed successfully.
- PR #28 remains Draft/Open/unmerged. No production Supabase migration, Edge Function deployment, auth/Gmail change, opening-screen change, or Android APK build was performed.
