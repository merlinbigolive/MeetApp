# MEEi Ludo + Chess multiplayer implementation plan

Status: draft design for PR #16. No production schema or Edge Function has been deployed.

## Locked product rules
- Ludo has exactly four players; Chess has exactly two.
- Both games are free: no Diamonds, entry fee, wagers, or cash rewards.
- Chat below each board is text-only. Every rendered message shows the sender's profile username.
- No voice or audio controls.

## Architecture
- Supabase Auth supplies the caller identity. The client never supplies a trusted user ID or username.
- A server-side Edge Function is the only game command boundary: create/join/match room, submit move, send chat, leave room, and fetch a room snapshot.
- Database transactions serialize room joins and moves. Every move includes an expected state version; stale commands are rejected.
- Ludo state (seat assignment, turn, dice roll, token positions, captures, home/finish state) is calculated on the server. Dice randomness is generated server-side.
- Chess moves are validated against full chess rules on the server, including check, checkmate, stalemate, castling, en passant, promotion, and draw conditions. Client-side board taps are only input intents.
- Persist an append-only move log and canonical state version. A reconnect fetches the canonical snapshot and then subscribes to private room notifications.
- Realtime is a notification channel only, not the source of truth. Broadcast only after a successful transaction.
- Chat sender identity is joined from `profiles`; do not trust a username submitted by the client. Enforce membership and message length/rate limits.
- A room cannot exceed its fixed player count. Matchmaking and seat allocation must be atomic to prevent double-joining.
- Disconnect/reconnect grace, abandoned-room cleanup, rematch behavior, and anti-spam thresholds must be defined before production rollout.

## Draft data model
See `supabase_games_multiplayer_draft.sql`. It defines private room, player, move, and text-chat storage with RLS enabled and no direct client table policies. It is deliberately not an applied migration.

## Required server endpoints
1. `games-room`: authenticated create/join/matchmaking and room snapshot.
2. `games-action`: validate and commit one Ludo/Chess action with optimistic version check.
3. `games-chat`: validate room membership, derive username from profile, enforce rate limits, store text message.
4. `games-presence`: optional presence heartbeat; never use presence as the authoritative player roster.

## Acceptance checks before connecting the mobile UI
- Concurrent join attempts never create a fifth Ludo player or third Chess player.
- A non-member cannot read room state, submit actions, or read/send chat.
- A player cannot move another player's pieces or act out of turn.
- Invalid chess moves and invalid Ludo token transitions are rejected server-side.
- Duplicate/replayed move requests do not advance state twice.
- Chat displays the canonical profile username and contains text only.
- Two real test accounts on separate devices see the same committed board and chat.
- RLS/security review and Supabase advisors pass before any live migration.

## Deployment boundary
This PR contains design artifacts only. No SQL has been run against the MEEi Supabase project; no secrets, paid services, auth-provider settings, SMS, or payment settings were changed.
