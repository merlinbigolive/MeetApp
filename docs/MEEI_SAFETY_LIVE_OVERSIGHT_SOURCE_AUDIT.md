# MEEi Safety & Live Oversight — Source Audit

Date: 2026-11-30
Branch reviewed: `feature/premium-ludo-chess-games`
Status: read-only code audit. This document records observed source behavior, not a production security certification. No production database, provider configuration, or app behavior was changed by this audit.

## 1. Direct-message translation

### Observed
- `App.tsx` already has a per-message Translate/Hide translation control.
- Target language state is restricted to `hi` or `en`; the chat header offers only Hindi and English.
- Translation is requested directly from the app using `https://translate.googleapis.com/translate_a/single?client=gtx...` with automatic source detection.
- Results are held in component state; original message body remains the displayed source text.
- No server-side translation provider abstraction, declared supported-language catalogue, account-level cost/rate controls, or server-side privacy boundary was found in the inspected app path.

### Gap / risk
- The current endpoint is an undocumented/unofficial web translation endpoint, not a production-grade contracted API. Do not treat its availability, privacy terms, capacity, or language coverage as guaranteed.
- Moving translation to a vetted provider or on-device model needs a provider decision and privacy/cost review. Do not add a paid provider or expose credentials in the APK without owner approval.

## 2. Direct messages and delete-for-everyone

### Observed
- `App.tsx` sends text messages by directly inserting into `public.messages` and sends voice messages by uploading audio to Supabase Storage then inserting a message row.
- The inspected app source contains no delete-for-everyone action, tombstone event, or deleted-message rendering path.
- The checked-in `schema.sql` does not define the `public.messages` table or its policies/functions, even though the client uses it.

### Gap / risk
- The authoritative message schema, RLS, triggers, realtime subscriptions, and deployed database functions must be inventoried before designing deletion. A client-only delete button would be unsafe and would not guarantee synchronized tombstones.
- Implement this as a server-authoritative transaction with participant authorization, idempotency, a tombstone visible to both users, offline/reconnect synchronization, and explicit evidence-retention handling. Do not guess the existing production schema or apply a migration without owner approval.

## 3. Live chat moderation and owner oversight

### Observed
- `LiveBroadcastModal.tsx` sends Live chat through the `send_live_chat_message` RPC and reloads chat messages through `get_live_chat_messages` / `get_live_pk_chat_messages`.
- The client code has creator/moderator tools to mute, kick out, or block viewers. These are participant-management controls, not automatic content moderation.
- The inspected `supabase/functions/livekit-control/index.ts` authenticates users and handles creator/viewer session actions, chat membership, and viewer moderation.
- No owner-only Live directory/viewing action, Live evidence-recording action, LiveKit Egress integration, evidence storage lifecycle, or recording audit workflow was found in the inspected LiveKit control function.
- No pre-send abuse classifier or profanity-filter call was found in the inspected Live chat client send path. The database function implementation for the Live chat RPCs was not present in the inspected source files, so server-side triggers/moderation cannot be ruled out.

### Gap / risk
- Do not assume LiveKit recording is available or configured. Verify the actual LiveKit deployment/plan, Egress availability, webhook/security model, storage, regional law, and cost before implementation.
- Build read-only Owner Live Oversight with separate owner-only authorization first. Keep private one-to-one calls excluded by default.
- Add server-authoritative moderation to the actual chat write boundary, after locating and testing the deployed RPC/database implementation.

## 4. Screenshot and screen-recording protection

### Observed
- `app.json` configures Expo, Android permissions, and LiveKit plugins.
- No screen-capture prevention config plugin or capture-state handling was found in the inspected Expo config and app source.
- Profile gallery media is rendered with React Native Image/VideoView components.

### Gap / risk
- Android native `FLAG_SECURE` coverage and iOS capture-state mitigation have not been demonstrated by the inspected source. A visual overlay is not a substitute for native window protection.
- Audit the generated Android/iOS native projects and all protected screens before implementing a shared native protection plugin. Test gallery, modals, app-switcher snapshots, LiveKit surfaces, and call flows on physical devices. Do not promise absolute prevention.

## 5. Existing central Admin coverage

- The current branch has a Games Marquee admin panel and a Games birthday settings screen.
- The inspected LiveKit control function has no owner-only oversight or recording capability.
- The previously committed `docs/MEEI_OWNER_ADMIN_ARCHITECTURE.md` and `docs/MEEI_ADMIN_CURRENT_STATE_AUDIT.md` remain architecture/inventory documents; they do not mean a central Owner Admin Panel is implemented.

## 6. Safe implementation order

1. Locate the authoritative deployed SQL/migrations for `messages`, Live chat RPCs, RLS, triggers, and realtime events. Read-only inspection first.
2. Design and test delete-for-everyone against the real schema; only then prepare a draft migration for owner review.
3. Decide the translation provider/model after comparing supported languages, privacy terms, reliability, and cost. Keep current translation behavior intact until a replacement is approved and tested.
4. Identify the LiveKit deployment and confirm Egress/recording capability and price; complete regional legal review and storage/retention design before any recording code.
5. Add server-side multilingual moderation at the authoritative message/comment/Live-chat write boundary, with false-positive and bypass tests.
6. Implement native capture protection and test physical Android/iOS devices before calling it complete.
7. Build owner-only Live read-only oversight and security-test its server-side authorization separately from recording permission.

## 7. Boundaries

- This audit did not change app runtime behavior or production Supabase.
- No SQL migration was applied.
- No recording or Live monitoring was activated.
- No paid translation, moderation, or LiveKit service was purchased or enabled.
- Actual deployed Supabase SQL/functions and LiveKit account capabilities remain to be verified.
