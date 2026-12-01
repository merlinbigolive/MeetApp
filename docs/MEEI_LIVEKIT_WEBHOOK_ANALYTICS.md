# MEEi LiveKit webhook and viewer-presence foundation

Status: feature-branch implementation and review-only SQL draft. Nothing in this document means the endpoint is deployed or analytics are active.

## What the endpoint does

- Accepts only POST requests using LiveKit's `application/webhook+json` content type.
- Verifies the signed request with the pinned `livekit-server-sdk@2.20.1` `WebhookReceiver`.
- Passes the exact raw request body and Authorization header to signature verification; it never parses and re-serializes the payload first.
- Normalizes only `participant_joined`, `participant_left`, `participant_connection_aborted`, and `room_finished`.
- Excludes service/non-account identities and the creator from viewer-presence intervals.
- Persists minimal event metadata through one database RPC. The unique LiveKit event UUID makes retries idempotent. Signed events that arrive before the app creates its live-session row remain pending and are replayed in event-time order when a later event for that room arrives.
- Does not store full webhook payloads, chat messages, tokens, or authorization headers.

## Required deployment order (not performed)

1. Review and test `supabase/drafts/livekit_webhook_analytics.sql` on a disposable Supabase database. Confirm the existing `live_sessions.provider_room_name` and `profiles.id` schema match.
2. Only after explicit founder approval, create/apply a reviewed migration and deploy the `livekit-webhook` Edge Function.
3. Configure the function secrets `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` to match the signing API key selected for the LiveKit webhook, plus the standard Supabase URL and service-role key.
4. Configure the LiveKit webhook destination to the deployed `livekit-webhook` function URL. Keep JWT verification disabled only for this endpoint because LiveKit authenticates using its signed webhook Authorization header.
5. Send a provider test event, verify signature rejection for altered payloads, verify duplicate delivery does not duplicate presence, and reconcile a sample room against LiveKit's participant list.

## Analytics boundaries

Presence intervals provide a trusted foundation for watch-time and concurrent-viewer calculations. The SQL draft includes a service-role-only rolling 30-day metrics function for verified watch-time, unique viewers, and peak concurrent unique viewers. It merges overlapping intervals for the same viewer and caps stale open sessions using the live heartbeat. It does not calculate engagement or the final popularity score, and it does not activate Global Live House eligibility. Those require validated engagement event sources and a separately reviewed ranking integration. Webhook delivery is retry-based but not guaranteed, so periodic room reconciliation remains necessary before treating analytics as complete.

The SQL file is a draft only. No production SQL was applied, no Edge Function was deployed, and no LiveKit webhook destination or secret was configured.
