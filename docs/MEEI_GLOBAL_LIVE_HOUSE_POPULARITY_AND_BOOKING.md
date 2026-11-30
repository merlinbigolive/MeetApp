# MEEi Global Live House — popularity and booking implementation plan

## Founder-approved product rules

- Global Live House applications live in Creator Center under the exact label **Apply For Global Live House**.
- Only real Live hosts who qualify as Popular Creators and meet the minimum of five hours of Live activity per day may apply.
- Popular Creators are the top 10% of eligible live creators, ranked on a rolling 30-day window using:
  1. verified average concurrent viewers;
  2. verified viewer watch time; and
  3. genuine engagement.
- Artificial/fake viewers and engagement must not count.
- Booking requests choose a date and time. A slot is confirmed only when available; overlapping bookings must be prevented atomically.
- Upcoming Hosts are ordered by booked slot time (not by the time they started streaming), ten per page, with actual profile photos/names and real Follow actions.
- The main Live screen retains the old country/trending discovery under Explore/More. The big live screen, tabs, floating comments, composer and Upcoming Hosts follow the founder's previously approved layout.
- The ineligible-access popup copy is fixed in the product requirements and must be used verbatim.

## Popularity scoring

The first implementation uses a transparent, unit-safe score: calculate each creator's percentile rank independently for average concurrent viewers, watch-time seconds, and unique engaged viewers, then take the arithmetic mean of the three percentiles. This gives each approved signal equal weight without adding incomparable raw values. The top `ceil(cohort size × 10%)` creators qualify. Ties are handled with stable metric and user-ID tie-breakers so repeated calculations produce the same order.

The pure ranking helper is in `supabase/functions/_shared/livePopularity.mjs`; its unit tests are in `tests/livePopularityPolicy.test.cjs`. It is not yet connected to production data or the app.

## Trusted analytics — required before enabling Popular status

Current `live_sessions` only records a creator's active broadcast and heartbeat. It does not retain the 30-day viewer/watch-time/engagement history needed to calculate popularity. The ranking helper must therefore never be fed client-supplied counters.

The proposed source of truth is signed LiveKit server webhooks:
- Verify each webhook signature against the raw request body using the LiveKit server SDK.
- Persist webhook event IDs for idempotency; safely handle retries and duplicate delivery.
- Use `participant_joined`, `participant_left`, `participant_connection_aborted`, `room_finished` and server-confirmed room state to account for viewer sessions.
- Exclude the broadcaster, service/agent identities, blocked/kicked viewers, duplicate identities and invalid sessions from audience metrics.
- Derive watch-time from server-observed join/leave intervals, close orphaned intervals on room-finished and via a bounded reconciliation job.
- Derive concurrent viewers from overlapping verified viewer intervals, not client counters.
- Count engagement as distinct verified viewers who perform eligible, non-spam chat/reaction actions; do not use raw event volume, paid boosts, fabricated gifts, or client-side counters.
- Apply anti-abuse controls: event deduplication, identity uniqueness, per-viewer/session caps, spam filtering, suspicious join/leave pattern checks and auditability.
- Retain only the minimum analytics needed, with access restricted to trusted server code and an explicit retention policy.

LiveKit webhooks are retried and may not be delivered, so the receiver must be idempotent and reconciliation must repair missing leave events. The signed webhook receiver and ingestion pipeline are a prerequisite, not an optional optimization.

## Eligibility and booking gates

- Popularity is evaluated from the rolling 30-day verified cohort.
- The separate five-hours-per-day rule is checked server-side using verified creator broadcast duration. The exact daily timezone/window and how a missed day affects an already confirmed booking need a founder decision before implementation.
- Creator Center is not present in the inspected branch yet; it must be built rather than pretending an existing screen exists.
- The booking duration/slot length has not been specified. Do not assume a one-hour slot or expose bookings until the founder approves slot duration.
- Store bookings with server-generated timestamps and a database-level non-overlap constraint/transaction so two creators cannot claim the same time.
- Booking confirmation, cancellation, waitlist (if any), rescheduling and no-show policy need explicit rules before launch.

## Build sequence

1. Add signed LiveKit webhook receiver and idempotent private event/presence storage; test invalid signatures, duplicate/replayed events, missed leave events and session reconciliation.
2. Add server-derived 30-day aggregates and anti-abuse filtering; test concurrent viewer math, watch-time caps, blocked users and unique engagement.
3. Connect the percentile ranking helper to trusted aggregates and expose a restricted server-side Popular eligibility RPC.
4. Build Creator Center and the eligibility popup; keep all gates server-enforced.
5. Add atomic booking and schedule APIs after slot duration and daily-timezone policy are approved.
6. Build Upcoming Hosts pagination and real Follow actions, then integrate the approved big Live screen while preserving Explore/More country discovery.
7. Run SQL security/advisor checks, automated tests, CI/APK build, and real-device login/live playback/booking tests. Do not merge PR #16 or apply production SQL without the founder's explicit approval.

## Not yet approved / unresolved

- Daily five-hour measurement timezone/window and missed-day handling.
- Global Live House slot duration, booking horizon, cancellation/reschedule and no-show rules.
- Whether the popularity cohort has a minimum verified broadcast-time/sample-size threshold.
- Final eligible engagement event types and the anti-abuse review/appeal process.
- Whether bookings are manually reviewable by an admin after automatic availability confirmation.
