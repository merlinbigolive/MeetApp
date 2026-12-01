# MEEi Live Translation — React Native Audio Track Switching Plan

Date: 2026-12-01
Status: SDK/API verification and implementation plan only. No runtime code changed.

## Repository facts verified on feature branch

- `package.json` declares `@livekit/react-native: ^3.2.0`, `@livekit/react-native-webrtc: ^150.2.0`, and `livekit-client: ^2.25.0`.
- `LiveBroadcastModal.tsx` uses `LiveKitRoom` with `audio={isCreator}`, `video={isCreator}`, and `options={{ adaptiveStream: { pixelDensity: "screen" } }}`.
- Existing `RoomTracks` calls `useTracks([Track.Source.Camera])` and renders video only.
- Existing viewer connects with `audio={false}`; this prop disables local microphone publishing, not remote audio playback. Remote tracks are normally auto-subscribed by LiveKit unless selective subscription is configured.
- The file does not currently expose viewer language/voice selection or translated audio controls.
- `package.json` is a manifest range, not proof of the exact resolved dependency patch version. A lockfile could not be confirmed at the repository root in this inspection.

## Official React Native SDK facts

The LiveKit React Native v3.2.0 SDK reference demonstrates:
- `LiveKitRoom` provides the room context.
- `useTracks([Track.Source.Camera])` is the current documented pattern for camera tracks.
- `AudioSession.startAudioSession()` and `stopAudioSession()` manage native audio sessions.
- Android media playback can use the media audio preset; the current MEEi call site has not yet been changed.
- Remote audio playback is automatic when subscribed; the React Native example does not require an `AudioTrack` rendering component.

Official reference:
- https://docs.livekit.io/reference/client-sdk-react-native/

The LiveKit general selective-subscription documentation describes:
- `autoSubscribe: false` at room connection time for manual subscription.
- `RemoteTrackPublication.setSubscribed(true|false)` to subscribe or unsubscribe.
- Handling already-published tracks after joining, as well as future `TrackPublished` events.

Official references:
- https://docs.livekit.io/transport/media/subscribe/
- https://docs.livekit.io/intro/basics/rooms-participants-tracks/tracks/

Important compatibility caveat:
The exact `LiveKitRoom` React Native v3.2.0 prop/configuration path for passing `autoSubscribe: false` was not established from the published RN example/reference inspected. Do not copy web-only `@livekit/components-react` hooks/components such as `useRoomContext` or `AudioTrack` into this React Native app. Confirm the exact exports/types in the pinned installed package before implementation.

## Safe target behavior

### Track naming
Publish translated outputs with explicit stable names, e.g.:
- `meei-translation-hi-male`
- `meei-translation-hi-female`
- `meei-translation-en-male`

Keep original creator microphone track as its existing publication. Do not rename or replace it.

### Viewer switching state machine
Viewer preference:
- `original`, or
- `translated` with target language and Male/Female voice.

Enforce a single audible programme:
1. On switching, immediately unsubscribe the currently selected remote audio publication.
2. Only after old programme is confirmed unsubscribed, subscribe to the requested new publication.
3. If new publication is unavailable or subscription fails, show a clear unavailable state and allow retry; do not silently fall back to playing both.
4. When the viewer leaves, release listeners and subscriptions.
5. Reconcile selected preference after reconnect and track republish.

A short silence during switching is acceptable; overlapping original and translated audio is not.

### Track subscription strategy
Preferred: configure selective subscription before room connection, then subscribe only to the selected original or translated publication. This prevents unwanted tracks from briefly auto-playing.

Fallback only if the installed RN SDK cannot configure selective subscription through `LiveKitRoom`: explicitly unsubscribe all non-selected audio publications as soon as the SDK exposes them. This fallback requires a measured test proving there is no audible overlap during join, late publication, reconnection, and language/voice switching.

## Next implementation gate

Before touching `LiveBroadcastModal.tsx`:
1. Inspect the exact installed package source/type declarations for the resolved `@livekit/react-native` and `livekit-client` versions.
2. Confirm the supported `LiveKitRoom` connection options path for `autoSubscribe: false`.
3. Confirm room access in RN via the actual exported context/hook or room ref (do not assume web component exports).
4. Confirm `Track.Source.Microphone` and publication name/track-kind fields in the resolved client types.
5. Build a small test-only viewer room with two published audio tracks and verify manual selection on Android first, then iOS.
6. Test original-to-translation and translation-to-original switching, late track publication, reconnect, missing translation, and rapid repeated taps.
7. Only then integrate UI into the production Live modal.

## No production side effects

No application code, Supabase schema/function, token policy, provider secret, billing, deployment, or production LiveKit room was changed. No provider has been selected or paid.
