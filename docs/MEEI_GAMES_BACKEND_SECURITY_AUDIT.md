# MEEi Games Backend Security & Integration Audit

**Audit date:** 2026-12-03  
**Source PR:** [#16 — premium Ludo and Chess games](https://github.com/merlinbigolive/MeetApp/pull/16)  
**Source branch:** `feature/premium-ludo-chess-games`  
**Working branch:** `feature/meei-games-livehouse-integration`  
**Status:** Audit only. No game code merged, no migration applied, no Edge Function deployed, and no production Supabase settings changed.

## Executive decision

Do **not** merge PR #16 wholesale. Its diff combines the Games work with unrelated profile, navigation, Google OAuth, and authentication changes, and it is based on `feature/public-long-videos-page` rather than the current MEEi premium-profile branch. Reuse only reviewed, isolated components and backend pieces.

The existing Games backend drafts are a useful starting point for matchmaking and text chat, but they are not a complete playable multiplayer system. The current `GamesScreen.tsx` explicitly labels itself a preview: dice are generated locally, Chess taps can move pieces without legal-move validation, and chat is local React state. It must not be presented as online multiplayer.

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

### 3. Critical missing multiplayer game engine — BLOCKER

The SQL draft creates room/state/move tables and matchmaking/chat RPCs, but does not provide authoritative Ludo or Chess state-transition RPCs.

Before online games can be enabled, implement server-authoritative operations for:

- Creating and retrieving a canonical room snapshot with a state version.
- Ludo dice generation on the server, turn ownership, token movement, safe squares, captures, home entry, extra turns, finish conditions, and winner calculation.
- Chess legal-move validation, check/checkmate, castling, en passant, promotion, stalemate, draw/resign handling, turn ownership, and winner calculation.
- Atomic state-version checks to reject stale/replayed moves.
- Realtime notifications as hints only; clients must reload canonical server state.
- Room membership checks for every read/write and reconnection path.

Clients must never choose authoritative dice values, declare legal moves, set the winner, or submit an authoritative resulting board.

### 4. Edge Function authentication — HARDEN BEFORE DEPLOYMENT

The three Games Edge Functions currently set `verify_jwt = false` and manually call Supabase Auth `getUser(jwt)`. This is an explicit manual verification path, not an unauthenticated endpoint, but it disables the platform-level JWT check.

Current Supabase guidance says user-only functions should normally keep `verify_jwt` enabled; disabling it removes the gateway check and leaves handler-level validation as the only check. Before deployment, test enabling the default platform check for these user-facing functions while retaining server-side identity derivation. Do not copy this setting blindly to webhooks or unrelated existing functions.

Also:
- Keep the service-role key server-side only.
- Do not return private gender or opponent-history fields to clients.
- Replace wildcard CORS with the actual trusted web origins if browser clients are supported; native Android calls do not need a wildcard browser origin.
- Add request-size limits, structured validation, abuse throttles, and safe error responses.

### 5. Games marquee admin authorization — BLOCKER

The draft currently authorizes `meei_role = admin` or `super_admin` in both the Edge Function and SQL.

This conflicts with the current MEEi RBAC blueprint:
- `main_admin` has global authority.
- `country_admin` is scoped to assigned ISO country codes.
- The legacy server-managed `meei_role=admin` claim is a global legacy check, not proof of the canonical Main Admin.
- Existing blueprint explicitly says not to automatically equate every legacy `admin` account with `main_admin`.

Do not enable the Games admin panel or deploy these admin RPCs using the current role check. Align it with the protected role-assignment model and audit requirements first. No role should be inferred from client-editable user metadata.

### 6. Birthday marquee privacy

The draft stores month/day only, validates the calendar date, stores an IANA time zone, and filters to opted-in users. The feed does not need to expose a full birth date or birth year.

Before enabling:
- Verify timezone edge cases and Feb 29 behavior.
- Confirm only the public username and approved country flag are exposed.
- Confirm users can withdraw consent and remove their birthday record.
- Test feed output to ensure no private birthday settings leak.

### 7. Current mobile UI is preview-only

`GamesScreen.tsx` currently:
- Generates dice locally with `Math.random()`.
- Allows Chess piece movement by tapping without legal-move enforcement.
- Stores chat in local component state.
- Shows a disclaimer that online matchmaking, shared game state, and cross-user chat require service integration.

Reuse the visual foundation only after it is adapted to real room/session state. Do not ship the current interactions as a working online game.

## Implementation order

1. Preserve this audit and isolate the PR #16 source files; do not merge its App.tsx.
2. Complete the server-authoritative game engine and state transition contract.
3. Harden and test matchmaking, room membership, chat, reconnect, and rate limits on a disposable test database.
4. Reconcile marquee authorization with MEEi `main_admin` / `country_admin` RBAC before enabling admin controls.
5. Integrate the Games UI into the existing app navigation without changing the locked global navigation design or authentication.
6. Run unit, SQL integration, concurrency, static security, and Android build tests.
7. Only after test evidence, prepare a reviewable PR. Production Supabase deployment remains a separate explicit gate.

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

The mobile lobby remains intentionally disconnected from the new room component until backend security review and runtime validation are complete. The original MEEi opening and Google authentication code were not changed. The Games Edge Function entries in `supabase/config.toml` use gateway JWT verification (`verify_jwt = true`) in addition to the handlers' explicit Supabase Auth user check.

Still blocking activation:
- Matchmaking candidate selection now always includes the authenticated caller's waiting ticket, then fills the remaining candidate slots with the oldest other waiters. This prevents a caller outside the first 16 queue entries from being silently starved; the atomic SQL match-claim still decides the winner.
- Games marquee admin actions are now explicitly fail-closed in both the Edge Function and draft SQL; legacy `meei_role=admin/super_admin` metadata cannot authorize them. Re-enable only after the protected assignment schema and country-scope checks are implemented and tested.
- Replace the Games marquee legacy `meei_role=admin/super_admin` authorization with the protected MEEi role-assignment model (`main_admin` and country-scoped `country_admin`) before enabling admin actions.
- Review CORS, request-size limits, and error/abuse handling on all four Edge Functions.
- Verify all SQL drafts against a disposable PostgreSQL database, including concurrency and transaction rollback.
- Validate the mobile API contracts against the SQL RPC return shapes and the current app navigation.
- Obtain a real CI run and Android build from this exact branch before calling the integration verified.

No migration has been applied to Supabase, no Edge Function has been deployed, and no production data or auth configuration has been changed.
