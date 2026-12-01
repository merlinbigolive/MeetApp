# MEEi Live Translation — Event-Confirmed Audio Switching (Current)

This document supersedes the earlier notes where the prototype filename was incorrectly identified.

## Current source files

- `src/live/translationAudioSubscription.mjs` — early queue-only prototype. **Do not integrate.** It awaits the SDK method return and is not sufficient because LiveKit `setSubscribed()` returns void.
- `src/live/exclusiveLiveAudioSubscription.mjs` — serialized controller that waits for explicit event-confirmation promises.
- `src/live/liveKitSubscriptionConfirmation.mjs` — listens to LiveKit room events and resolves/rejects those promises for the matching `trackSid`.
- `src/live/createLiveKitExclusiveAudioController.mjs` — composes the adapter and controller into one room-scoped API.
- Tests:
  - `tests/exclusiveLiveAudioSubscription.test.cjs`
  - `tests/liveKitSubscriptionConfirmation.test.cjs`
  - `tests/createLiveKitExclusiveAudioController.test.cjs`

## Runtime sequence

1. Create one composed controller for the viewer's connected LiveKit Room.
2. Choose the original microphone publication or the exact translated audio publication matching the viewer's language and Male/Female voice.
3. Call `controller.select(publication)`.
4. The controller registers for the expected event before calling `publication.setSubscribed()`.
5. When switching, it waits for the old publication's matching `TrackUnsubscribed` event before requesting the new publication.
6. It waits for the new publication's matching `TrackSubscribed` event before marking it active.
7. Call `controller.dispose()` when leaving or replacing the room; pending confirmations reject and listeners are removed.

## Important limitations before integration

- The adapter's timeout is a failure signal, not proof that a timed-out SFU request can never complete later. Before production integration, test late events and ensure timeout/reconnect recovery cannot leave a late audio track playing.
- The current helper does not itself enumerate existing publications, subscribe camera video under `autoSubscribe: false`, or handle viewer preference persistence.
- The existing `LiveBroadcastModal.tsx` remains unchanged. Creator and PK rooms must not accidentally receive viewer-only manual subscription settings.
- Test real Android audio routing, Bluetooth/speaker changes, app background/foreground, reconnection, publication removal, and rapid language/voice changes.
- Provider-side translation tracks do not exist yet. No paid provider has been selected or enabled.

## Product requirements preserved

- No subtitles or captions.
- Viewer selects a language and either Male or Female default AI voice.
- Original creator audio remains an option.
- Do not clone the creator's voice.
- No provider spend without founder approval.
