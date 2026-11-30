# MEEi Creator Wallet and Creator History — Backend Design

## Status and scope
This is a technical design baseline for the Creator Center Wallet and Creator History requirements. It is not a production migration and does not activate balances, transfers, earning, withdrawals, SVIP grants, payment collection or payouts. The existing base `schema.sql` currently defines profiles, follows, posts, comments and subscriptions; it does not define a Beans/Diamonds wallet, a financial ledger, creator withdrawal records or creator/game transaction history. Audit any additional migration files and live Supabase schema before implementation.

## User-facing read model
Every authenticated account can open Creator Center and view its own Wallet and Creator History. Creator eligibility does not control visibility of the panel. The read model must distinguish:
- Beans income (label the reporting period and whether it is gross, net, pending or available);
- available Diamonds;
- pending/held amounts, where applicable;
- SVIP Points, which remain a separate privilege balance and must never be mixed with Beans or Diamonds.

Creator History is a separate chronological list with filters for withdrawals, gifts sent, gifts received, game play, other credits and debits. Every row includes server event time rendered in a clearly labelled user-local timezone, event type, currency, amount, credit/debit direction and status. Game rows separately show entry/stake, outcome, loss and profit/winnings; do not treat the stake itself as profit.

## Proposed ledger model (to be reviewed before migration)
Use an append-only, server-owned journal rather than client-editable balance columns as financial truth. A practical relational design can include:
1. `wallet_accounts`: one account per user and currency (Beans, Diamonds; SVIP Points remain a separate domain/ledger if approved), unique on (user_id, currency), with account status and timestamps.
2. `wallet_transactions`: immutable transaction envelope with UUID, idempotency key, event type, source/reference IDs, status, server-created timestamp, and metadata constrained to non-sensitive operational fields.
3. `wallet_entries`: immutable debit/credit journal lines linked to a transaction and wallet account, integer minor units only (no floating-point money/balances), with currency and direction. Enforce balanced postings for transfers and system counterpart accounts where required.
4. `creator_withdrawal_requests`: user request, requested amount/currency, status lifecycle, payout reference, reviewer/processor, decision reason and timestamps. A request is not a completed withdrawal; only a reconciled payout event posts the final debit.
5. Domain event references for gifts and games: preserve gift ID/sender/receiver and game round/match ID, stake/entry, settlement outcome, and the source transaction IDs. Do not duplicate mutable financial truth into UI-specific tables.

A cached balance/read model may be added for performance only if it is transactionally maintained from the journal and can be rebuilt/reconciled. It is never the authority over the journal.

## Server-side operation boundaries
- All credits, debits, settlement, reversals and withdrawal state transitions happen in trusted server-side functions/RPCs with strict authorization. The client may submit a request but never a balance, final game outcome, payout success or ledger entry.
- Use database transactions/row locks or equivalent concurrency control, unique idempotency keys, validated event references and deterministic settlement. Duplicate retries must not double-credit or double-debit.
- Use append-only journal permissions: authenticated clients have no insert/update/delete privileges on ledger tables. Corrections are compensating reversal/adjustment transactions with actor, reason and reference to the original event.
- Enforce RLS so a user can read only their own wallet and Creator History. Any support/admin access is separately permissioned and audited.
- For games, the trusted game server determines result and settlement; record stake, return/winnings, net profit or loss and final status. The accounting formula and any game-specific policy must be explicitly defined and tested before launch.
- For gifts, separately record sender debit, receiver/creator credit (if applicable), platform/system allocation and any hold/fee only after the founder approves the relevant split. Do not assume gift face value equals creator earnings.
- For withdrawals, define eligibility, KYC, minimum/maximum, fees, tax treatment, payout provider, hold period, review and failed/reversed payout handling before enabling. These values are not specified by this design.
- For Diamonds, display the available balance as a virtual-item balance. Do not imply cash value or withdrawal rights unless a separate founder-approved policy and legal/platform review explicitly permit it.
- Beans, Diamonds and SVIP Points are distinct units. No conversion, transferability or cash equivalence is implied by this document.

## Required test coverage before any release
- RLS isolation: user A cannot read or mutate user B's balances, transactions, history or withdrawal requests.
- Client tampering: reject direct writes, forged credits/debits, fabricated game results and payout status.
- Idempotency and concurrency: repeated requests, simultaneous spends, retries, duplicate provider events and race conditions never create negative or duplicated balances.
- Ledger integrity: every posted transaction reconciles; reversals preserve original history; cached balances rebuild exactly from entries.
- Lifecycle: pending/held/available/failed/reversed states render accurately; requested withdrawal is never shown as paid.
- History: date/time timezone display, sorting, filtering, pagination and currency labels; game stake/loss/profit and gift sent/received are distinct.
- Operational: backup/restore, reconciliation alerts, audit logs, rate limits and owner-controlled emergency disable.

## Decisions still requiring explicit founder approval
This design intentionally does not invent:
- what Beans represent, how creator income is calculated, gift revenue splits or platform fees;
- whether Beans are withdrawable, payout eligibility, withdrawal thresholds, schedules, fees or tax rules;
- game-specific stake, prize, loss/profit and settlement formulas;
- any conversion or transfer between Beans, Diamonds and SVIP Points;
- any Diamond-to-cash or other redemption policy.

Do not implement or activate these undecided rules. First inspect the full current Supabase schema/migrations and all existing gift/game settlement flows, then prepare a migration and server-function plan for review. Never apply it to production without explicit founder approval.


## Repository integration audit — 2026-11-30

The following source files on `feature/premium-ludo-chess-games` were inspected as the next integration audit. These findings describe the inspected branch files only; they are not a claim about the live Supabase database or every repository path.

### Live gifts and Beans

- `LiveBroadcastModal.tsx` (892 lines; blob `602d56b5711bc76c4b13f03383ebbad43bcc0b0f`) contains Live join/leave, chat, moderation, room popups and PK controls. No gift-send UI, Beans debit, creator-credit operation or wallet/history read was found in this file.
- `supabase/functions/livekit-control/index.ts` (523 lines; blob `11e4fcc559a275a2a02ca48198e648ff4ab18d28`) handles Live room lifecycle, heartbeat, join, chat membership, PK and moderation. No gift/Beans ledger action was found in this function.
- `App.tsx` contains policy text describing Diamonds/gifts, a rolling 30-day in-app complaint window and attributable temporary Beans holds for creators after payment disputes, plus separate creator-earnings/payout terms. These are policy statements, not evidence that the corresponding gift posting, hold, release or payout ledger is implemented.
- Result: the inspected Live client and LiveKit control boundary do not provide a verified gift-to-wallet integration point. Locate and audit any separate gift catalogue/sending backend and the live database objects before designing a connector or migration. Do not create synthetic gift records or balances.

### Ludo/Chess settlement

- `GamesScreen.tsx` (408 lines; blob `d1ad8e99996a82a6d94e07a73f9c8bd5e30eff13`) describes itself as a preview interface; its disclaimer says online matchmaking, shared game state and cross-user chat require service connection.
- `docs/games-multiplayer-architecture.md` explicitly states both games are free: no Diamonds, entry fee, wagers or cash rewards.
- `supabase_games_multiplayer_draft.sql` (599 lines; blob `81757025fe27266a91633c267b5ef74526434161`) is labelled a schema draft, not an applied migration. Its game tables cover rooms, players, moves, chat, matchmaking profiles, match history and queue. It explicitly excludes entry fees, Diamonds, wagers and cash rewards. No stake, financial settlement or winnings ledger is defined in the inspected draft.
- `supabase/functions/games-matchmaking/index.ts` (197 lines; blob `1d7143bc98d88ff1cd99fa427380f59142d454c0`) handles matchmaking profile, queue and room matching; it does not settle a game or post wallet entries. `supabase/functions/games-chat/index.ts` handles chat only.
- Result: game history can later show non-financial match metadata/results if a trusted result source is implemented, but the requested stake/loss/profit fields must remain absent or explicitly “not applicable” while games are free. Any paid/staked game mode is a separate product, legal and financial decision; do not silently add it to the free-game design.

### Safe next implementation boundary

1. Identify the actual gift catalogue/sending code and the corresponding database functions/tables, including any migrations outside the files inspected above.
2. Inspect current Supabase schema and deployed function versions read-only before treating any policy-described Beans hold or ledger as live.
3. Keep the Wallet panel/history as a read-only, empty/unavailable state until authoritative sources are verified; never invent balances or transaction rows.
4. Keep Ludo/Chess free as currently specified. No stake, wager, prize, loss/profit or payout logic is authorized by this audit.
5. Prepare any proposed migration and server-side integration only after the existing gift backend and schema are traced; production changes still require explicit founder approval.


## Wider branch inventory and specification-to-code gap — 2026-11-30

A recursive Git tree was read at the exact branch commit `d3b80af577ddc3ea856bc6b57d4bd5745b505415`: 195 tracked paths, with no tracked path named for a gift sender/catalogue, Beans wallet, creator wallet, or withdrawal backend. This filename inventory is a discovery aid, not proof that no feature is hidden in a generically named file.

Additional relevant specifications were inspected:

- `docs/MEEI_CREATOR_MONTHLY_SUBSCRIPTIONS.md` separates creator-subscription revenue (approved 70% creator / 30% platform split) from Live Gifts / Beans. It requires a server-verified, idempotent subscription ledger, but explicitly defers subscription billing and payouts to the final monetization phase. Do not reuse its 70/30 split for gifts.
- `docs/MEEI_NEW_CREATOR_WELCOME_BOOST.md` specifies one platform-funded Diamond welcome reward and says it must use an existing authoritative Diamond/earnings ledger. It also explicitly says this specification alone does not mean production code/payment flow exists. No such ledger was found in the inspected branch files.
- `docs/MEEI_LIVE_PK_PREMIUM_STAGE.md` expects confirmed gift events and an authoritative gift/PK scoring source for animations and scores. It is a presentation specification and does not authorize changing gift pricing or monetization. The inspected Live PK SQL/function files contain battle, timer, chat, moderation and session-lock logic, but no gift event ingestion, gift ledger posting or wallet debit/credit.
- `MEEI_RAZORPAY_PAYMENT_SETUP.md` documents a future server-side Diamond top-up flow with verified provider events and idempotent credit. It is setup/specification material; the branch inventory contains no Razorpay payment Edge Function or Diamond-credit migration among the tracked paths inspected.

Selected Live SQL inspection (all on this branch) covered `supabase_live_discovery_setup.sql`, `supabase_meei_livekit_room_setup.sql`, `supabase_meei_live_pk_battle_core.sql`, `supabase_meei_live_pk_rate_limits.sql`, `supabase_first_creator_global_live_boost.sql`, `supabase_first_creator_global_live_boost_session_index.sql`, `supabase_global_live_boost_room_popup_producer.sql`, `supabase_live_room_popup_events_setup.sql`, `supabase_meei_livekit_action_rate_limits.sql`, `supabase_live_session_privacy_hardening.sql`, `supabase_live_viewer_and_post_engagement_privacy_hardening.sql`, and `supabase_allow_live_room_admin_moderator_boost_popups.sql`. These define Live sessions, PK, creator discovery boosts, room popups, privacy and rate limits; none defines a gift/Beans/creator-wallet ledger.

### Updated conclusion

The product specifications refer to a future or separately expected authoritative gift/Diamond/earnings ledger, but the inspected repository branch does not currently expose a verified implementation of that ledger or a gift posting endpoint. The next safe step is not to wire a wallet to guessed tables: first reconcile the actual Supabase project's deployed schema/functions and identify whether the authoritative ledger exists outside this repository. If it does not exist, prepare a complete proposed ledger plus gift event contract for founder review. Until then, keep all wallet amounts and histories unavailable rather than fabricated, and do not activate the welcome Diamond grant, Diamond purchases, gifts monetization or payouts.


## Connected Supabase project — read-only production audit — 2026-11-30

A read-only inspection was performed against the connected MEEi Supabase project. No SQL DDL, migration, data write, Edge Function deployment or configuration change was performed.

### Deployed database findings

- The live database's non-system table inventory includes the existing profile, social, messaging, Live session/chat, Live PK, moderation, discovery-boost, popup, subscription and rate-limit tables.
- No deployed table was found for a gift catalogue/event, Beans balance, Diamonds wallet/ledger, creator earnings ledger, withdrawal request, payout, or game financial settlement.
- The subscriptions table exists, but the inspected table inventory does not show a separate creator-subscription accounting ledger or gift/Beans ledger.
- The deployed private creator-related table is private.creator_global_live_boosts, which tracks discovery boost sessions/timing, not creator earnings.
- The migration history currently lists 38 migrations, through the Live popup/creator global boost work; no gift, wallet, Beans, Diamond-credit or withdrawal migration appears in that history.

### Deployed Edge Function findings

The project currently lists four active Edge Functions: meei-contact-discovery, bright-responder, livekit-control, and send-message-push. No dedicated gift, Diamond purchase/credit, Beans, creator wallet, withdrawal or payout function is deployed.

The deployed livekit-control function source was fetched read-only (version 13). It contains Live/PK control logic and no gift, Beans, wallet, Diamond, withdrawal, payout or ledger implementation. The deployed bright-responder function source was also fetched read-only; no gift/Beans/wallet/Diamond/withdrawal/payout/ledger implementation was found there.

### Production conclusion

The live Supabase project confirms the repository audit: there is currently no verified financial ledger or gift transaction backend in this connected project. Some product documents refer to an “existing authoritative” Diamond/earnings ledger, but the connected project's current schema and deployed functions do not contain it. Treat those statements as a future integration requirement, not proof of a deployed backend.

Do not show real-looking balances, enable gift debit/creator credit, grant the one-time welcome Diamond, enable Diamond top-ups, or allow withdrawal requests until a reviewed ledger and trusted server-side event contract are implemented and tested. The next engineering deliverable should be a proposed schema/RPC/Edge Function package plus a gift event contract, committed to the feature branch for review only. It must not be applied to production without explicit founder approval.
