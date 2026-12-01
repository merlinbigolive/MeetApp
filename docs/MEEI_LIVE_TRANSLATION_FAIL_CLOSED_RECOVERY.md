# MEEi Live Translation — Fail-Closed Audio Switching Recovery

Status: implementation safety note; not yet integrated into the app.

## Why this gate is necessary

LiveKit's `RemoteTrackPublication.setSubscribed(boolean)` is a request API, not a completion promise. The current event adapter waits for `TrackSubscribed` and `TrackUnsubscribed`, but its timeout only means that the expected event was not observed before the deadline. It does **not** prove that the SFU will never complete the request later.

That creates two distinct late-event hazards:

- A subscribe request can time out, then complete later. If the controller has already treated the request as inactive and starts another selection, the viewer could hear two audio tracks.
- An unsubscribe request can time out, then complete later. The controller's local active-state may no longer describe what the SFU is actually sending.

A timeout must therefore be treated as an **unknown media state**, not as a normal recoverable selection error.

## Required fail-closed behavior before app integration

1. The controller must enter a terminal `faulted` state after any subscription or unsubscription confirmation failure, timeout, room disconnect, or publication-removal race.
2. Once faulted, it must reject every new selection. It must never attempt to switch to another audio publication while the actual SFU subscription state is unknown.
3. The caller must retire the entire viewer LiveKit room connection after a fault and establish a fresh room connection before enabling audio selection again. Do not simply clear the controller's local state and reuse the same room.
4. Retiring the room must be verified to stop all remote audio, including a subscription that completes after the original timeout. The exact SDK disconnect/teardown behavior must be exercised against the app's resolved SDK versions before this is accepted.
5. The controller must expose an explicit fault indicator/error to the UI owner. The UI should show a recoverable reconnect state, not silently switch audio or claim the new language is active.
6. On room replacement, dispose the old confirmation adapter and controller, remove all listeners, and ensure callbacks from the old room cannot mutate the new room's selection state.
7. A late `TrackSubscribed` event for a retired room must never be interpreted as success for the replacement room. Keep controllers and event listeners strictly room-scoped.

## Required tests

Use a controllable fake room/publication that can delay events independently of `setSubscribed()`.

- Subscribe timeout followed by a late `TrackSubscribed`: controller remains faulted; no second publication is requested; the room is retired.
- Unsubscribe timeout followed by a late `TrackUnsubscribed`: controller remains faulted; no translated publication is requested; the room is retired.
- Room disconnect while subscribing or unsubscribing: controller faults and rejects later selections.
- Publication unpublish while subscribing: controller faults and does not select a fallback publication.
- Rapid language/voice changes while a confirmation is pending: at most one in-flight switch; if confirmation fails, no later selection is attempted.
- Old-room late events after reconnect: they cannot change the new controller's active/desired track state.
- Teardown after a late subscribe request: verify on a real isolated LiveKit room that disconnecting the viewer removes the late-arriving subscription and no audio leaks into the replacement room.

## Integration gate

Do not add `autoSubscribe: false` to the production viewer `LiveKitRoom` until all of the following are verified:

- Fail-closed controller behavior and late-event tests pass.
- Camera video remains subscribed and renders correctly with manual audio subscription.
- Existing audio publications are enumerated after connect, and future `TrackPublished` events are handled.
- Original creator audio and exactly one selected translated track are the only permitted viewer audio choices.
- Reconnect, rapid selection, track removal, background/foreground, speaker/Bluetooth routing, and Android physical-device behavior are validated.
- Creator publishing rooms and PK rooms remain unchanged.

## Product and spending boundaries

- No subtitles or captions.
- Viewer selects a language and Male or Female default AI voice.
- Original creator audio remains available.
- Do not clone the creator's personal voice.
- No translation provider is selected or activated by this note.
- No paid API, production Supabase migration, deployment, or merge is authorized by this work.
