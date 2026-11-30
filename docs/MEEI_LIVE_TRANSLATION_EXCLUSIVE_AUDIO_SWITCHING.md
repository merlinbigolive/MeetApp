# MEEi Live Translation — Exclusive Audio Switching Implementation Notes

Status: isolated implementation only; not wired into `LiveBroadcastModal.tsx`.

## Important LiveKit API correction

The LiveKit JavaScript SDK's `RemoteTrackPublication.setSubscribed(boolean)` returns `void`. It sends a subscription request; awaiting its return value does **not** prove that the SFU has completed the subscription change.

For that reason, `src/live/exclusiveLiveAudioSubscription.mjs` is only an early queueing prototype and must not be integrated. The event-confirmed implementation is:

- `src/live/exclusiveLiveAudioSubscription.mjs`
- `tests/exclusiveLiveAudioSubscription.test.cjs`

It identifies publications by `trackSid` and requires two event-backed confirmation callbacks:
- `waitForUnsubscribed(trackSid)`: register a listener for `RoomEvent.TrackUnsubscribed` before calling `publication.setSubscribed(false)`.
- `waitForSubscribed(trackSid)`: register a listener for `RoomEvent.TrackSubscribed` before calling `publication.setSubscribed(true)`.

The callback promises must reject on timeout, disconnection, publication removal, or subscription failure. Do not resolve merely because `setSubscribed()` returned.

## Required integration sequence

1. For viewer rooms only, connect with `autoSubscribe: false`; do not apply this to creator publishing rooms.
2. Enumerate existing remote participant publications after connection because `RoomEvent.TrackPublished` does not replay publications that existed before the local participant joined.
3. Subscribe to the creator camera publication needed by the existing video UI.
4. Keep original creator microphone audio as one selectable publication.
5. Match translated audio publications using the agreed publication name format, such as `meei-translation-hi-female`, and `Track.Kind.Audio`. Do not infer the track source from a server-side publisher's microphone source.
6. Register `TrackSubscribed`, `TrackUnsubscribed`, `TrackSubscriptionFailed`, `TrackUnpublished`, and disconnect/reconnect handlers.
7. Use the event-confirmed controller to unsubscribe the current audio publication and wait for `TrackUnsubscribed` before requesting the next one. Wait for `TrackSubscribed` before marking the new selection active.
8. On reconnect, rebuild publication state and reconcile the latest viewer selection. Ignore stale event callbacks from a previous room connection.
9. Test Android audio routing, speaker/earpiece/Bluetooth behavior, late publication, missing language/voice, rapid taps, provider interruption, and room reconnect on a physical device.

## Safety and product constraints

- Never intentionally subscribe to original and translated audio simultaneously for one viewer.
- Original audio remains available as a viewer choice.
- Only one translated publication matching the viewer's chosen language and Male/Female voice is selected.
- No subtitles or captions are part of this feature.
- Do not clone the creator's voice.
- Do not integrate into the production Live screen until the isolated event-confirmation tests and physical Android audio tests pass.
- No paid translation provider or API is activated by this work.

## SDK references

The v2.25.0 API reference documents `RemoteTrackPublication.trackSid` and `setSubscribed()`; the method returns `void`. The v2.25.0 room events document `TrackSubscribed`, `TrackUnsubscribed`, and `TrackSubscriptionFailed` events. These are the completion signals required by the controller.
