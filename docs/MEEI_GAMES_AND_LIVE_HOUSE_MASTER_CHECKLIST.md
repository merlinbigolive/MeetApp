# MEEi Games + Live House — Master Integration Checklist

Status: initial source audit completed; implementation not yet merged into the active app branch.
Working branch: `feature/meei-premium-profile-rebuild`
Current branch head at audit: `dfb88348385d8b777be5c51dd1fde3a9dfe3f0f6`

## 0. Guardrails

- [ ] Reuse the two founder-supplied HTML prototypes as the design/interaction reference; do not regenerate their UI from scratch.
- [ ] Port behavior into the existing Expo / React Native app. Do not ship the HTML/Tailwind/canvas demo as the native app screen.
- [ ] Keep the repository name `MeetApp`; do not rename it.
- [ ] Work only on the feature branch; do not modify `main`.
- [ ] Preserve the approved global bottom navigation exactly: FEED, SEARCH, LIVE, CREATE (+), GAMES, MESSAGE, PROFILE. Preserve Android safe-area spacing.
- [ ] Do not apply draft SQL or deploy Edge Functions to production Supabase until migrations, RLS, server authorization, and CI are reviewed.
- [ ] No fabricated users, online counts, viewer counts, connection states, or successful match states in production UI.
- [ ] Keep payments/Razorpay out of scope.

## 1. MEEi GAMES — Ludo + Chess

### Locked product behavior
- [x] Ludo is a four-player game; Chess is a two-player game.
- [x] Both games are free: no Diamonds, entry fee, wagers, cash rewards, or paid unlock.
- [x] Match chat is text-only and appears below the board; every message displays the canonical sender username.
- [x] No voice/audio chat.
- [x] Gender-aware matchmaking is voluntary and private; never infer gender or expose it to opponents.
- [x] Birthday marquee is opt-in and must reveal only month/day-derived birthday eligibility, username, and country flag.
- [x] Admin marquee supports Ludo, Chess, or both, with server-side authorization and audit history.

### UI prototype inventory
- [x] Games hub with Ludo card above Chess card.
- [x] Matchmaking view with cancel action and player-slot preview.
- [x] Separate active Ludo and Chess boards.
- [x] Ludo 15×15 board, four player/token areas, dice, safe squares, captures, home stretch.
- [x] Chess 8×8 board, move highlights/history, promotion choices, draw/resign/rematch controls.
- [x] Match-scoped text chat, exit confirmation, result view, and the approved seven-item navigation.
- [ ] Replace all simulated matchmaking, bots, local-only state, and simulated disconnect/reconnect with authoritative server sessions.
- [ ] Do not carry demo timeout or simulated player identities into production.

### Existing implementation to reuse/reconcile
- [x] Open PR #16 contains a separate `GamesScreen.tsx`, birthday settings, admin marquee panel, matchmaking/chat/marquee Edge Function drafts, SQL drafts, and tests.
- [ ] PR #16 is based on a different feature branch; review and port only the compatible changes onto this working branch. Do not merge its base branch wholesale.
- [ ] Reconcile the React Native UI with the uploaded 2,003-line HTML prototype and current app navigation.
- [ ] Review the existing draft matchmaking fairness policy and its configurable fallback before enabling queues.
- [ ] Confirm all draft SQL and Edge Function contracts match the current app schema and current admin RBAC model.

### Server authority and release work
- [ ] Finalize and test atomic queue join/leave, stale-ticket cleanup, duplicate prevention, and exactly 4 Ludo / 2 Chess seats.
- [ ] Implement authoritative Ludo dice rolls, turn order, token movement, captures, safe squares, home completion, and win detection.
- [ ] Implement authoritative Chess legal moves and full rules (check/checkmate, castling, en passant, promotion, draws, resignation).
- [ ] Persist canonical room state with versioning; reject stale or out-of-turn actions.
- [ ] Use Realtime only as a notification channel; clients reload canonical server state.
- [ ] Enforce room-member-only chat read/send, canonical usernames, message limits, rate limits, and match isolation.
- [ ] Verify birthday opt-in, timezone/date policy, admin authorization, announcement scheduling, and audit trail.
- [ ] Add/retain unit, Edge Function contract, and PostgreSQL concurrency/integration tests.
- [ ] Test Ludo with four real accounts and Chess with two real accounts on separate devices before rollout.

## 2. MEEi LIVE — Live House

### Uploaded prototype inventory
- [x] MEEi LIVE header with More menu.
- [x] Local / Popular / Explore discovery tabs.
- [x] Featured Live House stage with host identity, Follow, LIVE status, caption, location, and viewer metadata.
- [x] Live comments, gift tray, floating gift animation, and horizontal creator strip.
- [x] Explore country selector with eight country flags.
- [x] Approved global seven-item bottom navigation.
- [ ] Replace demo host records, generated stage canvas, sample viewer counts, sample chat, and demo gifts with real app/session data.
- [ ] Keep all empty/loading/error states honest when no real live session is available.
- [ ] The prototype's 10-minute host rotation and offline-host failover are product requirements to validate and implement server-side; the demo's manual Next Host button is not production behavior.
- [ ] Do not make gifts charge or deduct currency until the separate wallet/payment system is approved and secure.

### Existing implementation to reuse/reconcile
- [x] Current app already has real Live discovery data and a LiveKit-backed `LiveBroadcastModal`.
- [x] Open PR #19 already redesigns the Live discovery UI using real active sessions; it is based directly on this working branch.
- [ ] Review PR #19 and reuse its compatible dark-luxury discovery work rather than duplicating the existing Live tab.
- [ ] Integrate the featured Live House stage with a real active session and the existing viewer join flow.
- [ ] Reuse the current creator broadcast, viewer room, chat, moderation, and LiveKit lifecycle; do not create a parallel fake streaming stack.
- [ ] Confirm Local filtering uses consented/available location data and a real distance calculation; never display hard-coded distances.
- [ ] Confirm Popular ordering uses a trusted server-side popularity metric; never trust client-supplied viewer totals.
- [ ] Confirm Explore country filters use actual active creators and do not fall back to unrelated countries when a selected country has no results.
- [ ] Verify Follow, report, chat, and moderation actions use existing authenticated app services and permission checks.
- [ ] Keep gift selection visual-only until wallet posting, balance checks, idempotency, and ledger/audit work are approved.

### Live reliability and safety
- [ ] Verify creator heartbeat/offline detection and stale-session cleanup.
- [ ] Implement and test global rotation/failover without interrupting an active creator session or creating duplicate featured sessions.
- [ ] Verify viewer count source, update frequency, privacy, and zero/unknown states.
- [ ] Verify Live chat membership, moderation, blocking/reporting, rate limits, and reconnect behavior.
- [ ] Verify safe-area layout, Android back behavior, loading states, empty states, and network recovery.
- [ ] Add focused tests for discovery filtering, featured-session selection, rotation/failover, and moderation boundaries.

## 3. Integration and acceptance

- [ ] Keep Games and Live modules separate from profile/auth work; do not change Google/phone authentication as part of this task.
- [ ] Keep existing production data untouched; draft migrations remain drafts until separately reviewed.
- [ ] Run TypeScript, unit tests, SQL integration tests, Expo config validation, and Android bundle export.
- [ ] Build a standalone APK only after required checks pass; report exact run and artifact status.
- [ ] Install and inspect the real screens on an Android device; do not substitute static mockups for the running app.
- [ ] Record remaining failures and blockers honestly; do not mark any feature complete based only on a UI prototype.

## Current baseline

- Active branch: `feature/meei-premium-profile-rebuild`.
- Existing app Live discovery and LiveKit room functionality are present in `App.tsx` and `LiveBroadcastModal.tsx`.
- Games is not yet present in the active branch tree; the substantial Games work is currently in open PR #16 on a different base branch.
- Live discovery redesign is in open PR #19 on the active branch.
- The uploaded HTML files are local UI/demo prototypes, not production multiplayer or streaming implementations.
