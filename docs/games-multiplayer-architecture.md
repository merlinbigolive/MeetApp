# MEEi Ludo + Chess multiplayer implementation plan

Status: draft design for PR #16. No production schema or Edge Function has been deployed.

## Locked product rules
- Ludo has exactly four players; Chess has exactly two players.
- Both games are free: no Diamonds, entry fee, wagers, or cash rewards.
- Chat below each board is text-only. Every rendered message shows the sender's profile username.
- No voice or audio controls.

## Gender-balanced matchmaking (founder-approved)
- Apply the same fairness policy to Ludo and Chess.
- Gender is a voluntary, self-declared matchmaking attribute, never inferred from a name, photo, voice, or other profile information.
- The current `public.profiles` table has no gender field. Keep this attribute in the private `game_matchmaking_profiles` table; do not expose it on public profiles or in chat.
- Only users who explicitly opt in to gender-aware matchmaking contribute a male/female value. Users who do not opt in, or choose undisclosed, remain eligible and are treated as unknown for balancing.
- Chess: prefer a male/female pairing when both are waiting; otherwise choose the fairest available opponent.
- Ludo: when the available opted-in pool allows it, prefer a 2 male + 2 female group. If that exact balance is impossible, minimize the gender imbalance without excluding undisclosed/non-opted-in players.
- Avoid repeating the same same-gender opponent/group when other suitable players are available. Use recent match history as a fairness penalty, not an absolute block.
- Never leave a player waiting indefinitely just to achieve a gender mix. The approved fallback is **30 seconds (30,000 ms)**; after the threshold, select the fairest available valid group using queue age first. The Edge Function reads this from the server-only `GAMES_MATCHMAKING_FALLBACK_MS` secret, which must be set to `30000` before matchmaking is enabled. Never put this value in an Expo/public client variable.
- Matchmaking must remain atomic: lock/claim candidate tickets in a transaction, re-check eligibility and recent history, then create the room and persist pairwise match history. Concurrent requests must not assign one player to two active matches.
- Do not reveal another player's private matchmaking attribute in API responses. Return only the match/seat details needed to play.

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

## Draft data model and selector
See `supabase_games_multiplayer_draft.sql`. It defines private room, player, move, chat, voluntary matchmaking preference, and pairwise match-history storage with RLS enabled and no direct client table policies. It is deliberately not an applied migration.

The pure candidate-ranking helper is `supabase/functions/_shared/game-matchmaking.mjs`, with unit coverage in `tests/gameMatchmakingPolicy.test.mjs`. It ranks a bounded candidate set for Chess/Ludo, applies the gender-balance preference, penalizes recent repeat opponents, keeps undisclosed/opted-out users eligible, and switches the entire candidate set to queue-age-first fallback once the oldest ticket reaches the configured threshold.

The schema draft now also includes a private waiting queue and service-role-only RPCs: `games_set_matchmaking_profile`, `games_queue_join`, `games_queue_leave`, `games_matchmaking_candidates`, `games_get_my_active_room`, and `games_create_match_from_queue`. Match creation acquires per-player advisory locks in deterministic order, locks all selected queue rows, checks that every ticket is still waiting, rejects users already seated in an active room, creates exactly the required seats, marks tickets matched, and records all unordered opponent pairs in one transaction. Queue join/cancel and preference updates use the same per-player lock, preventing races between queue changes and match creation. The SQL integration suite is `tests/gameMatchmakingPostgres.integration.test.cjs` with its disposable fixture at `tests/fixtures/game-matchmaking-postgres.sql`.

Authenticated Edge Function drafts now exist at `supabase/functions/games-matchmaking/index.ts` and `supabase/functions/games-chat/index.ts`. Matchmaking verifies the bearer JWT with Supabase Auth, derives the user ID only from the verified session, optionally saves a voluntary gender preference, joins/cancels the queue, requires the caller in the selected group, and returns only room status/ID (never gender or opponent-history data). It reuses an existing active room after a lost-response retry. Configure the server-only `GAMES_MATCHMAKING_FALLBACK_MS=30000` Edge Function secret before enabling matchmaking. This records the founder-approved 30-second fallback; the function intentionally fails closed if the secret is missing or invalid.

The chat RPCs enforce active room membership for sending, room membership for reading, a 1–300 character text limit, and a server-side limit of five messages per sender in ten seconds. Sender usernames are looked up from `public.profiles.username`; a client cannot supply or spoof the displayed username. The Edge Function supports only text send/list actions—no voice, audio, images, or attachments.

These are draft code artifacts only. They have not been deployed or run against the production Supabase project.

## Runtime implementation now present on the isolated integration branch
- `supabase/functions/_shared/game-ludo.mjs` implements server-side dice, turn, token release/movement, exact-finish, capture, bonus-turn and three-sixes handling.
- `supabase/functions/games-action/index.ts` verifies the caller JWT, uses `chess.js` for legal Chess moves and delegates Ludo actions to the server rules module.
- `supabase_games_multiplayer_runtime_draft.sql` adds service-role-only room initialization, membership-checked snapshots, optimistic state-version locking, append-only move records, and a member-only private Realtime notification policy.
- `GamesMultiplayerRoom.tsx` connects the mobile UI to matchmaking, server actions, canonical snapshots, private room notifications, polling fallback, and text-only room chat.
- `GamesMatchmakingSettings.tsx` gives users explicit opt-in/out control for private gender-balanced matching; the preference is not shown to opponents.
- `GamesAnnouncementMarquee.tsx` displays the opt-in birthday/admin feed above the live board.

These additions remain review-only until CI/static checks pass, the draft SQL is reviewed and separately approved for deployment, the four implemented Edge Functions (`games-matchmaking`, `games-action`, `games-chat`, and `games-marquee`) are deployed with required secrets, and two/four real accounts on separate Android devices complete end-to-end tests.

## Required server endpoints
1. `games-matchmaking`: authenticated preferences, queue join/cancel, and atomic match creation.
2. `games-action`: validate and commit one Ludo/Chess action with optimistic version check; return canonical room snapshots.
3. `games-chat`: validate room membership, derive username from profile, enforce rate limits, and store text messages.
4. `games-marquee`: serve birthday/admin announcements with private opt-in and audited admin controls.

## Acceptance checks before connecting the mobile UI
- Concurrent join attempts never create a fifth Ludo player or third Chess player.
- A non-member cannot read room state, submit actions, or read/send chat.
- A player cannot move another player's pieces or act out of turn.
- Invalid chess moves and invalid Ludo token transitions are rejected server-side.
- Duplicate/replayed move requests do not advance state twice.
- Chat displays the canonical profile username and contains text only.
- Chess prefers mixed-gender pairings when opted-in candidates are available.
- Ludo prefers a 2+2 male/female balance when possible; otherwise minimizes imbalance.
- Recent same-gender repeat pairings are avoided when alternatives exist.
- Opt-out/undisclosed users are not excluded, and no gender attribute is leaked to opponents.
- Gender balance never causes indefinite waiting; timeout fallback creates the fairest available match.
- Two real test accounts on separate devices see the same committed board and chat.
- RLS/security review and Supabase advisors pass before any live migration.

## Deployment boundary
This PR contains design/schema draft artifacts only. No SQL has been run against the MEEi Supabase project; no Edge Function has been deployed. No secrets, paid services, auth-provider settings, SMS, or payment settings were changed.
