# MEEi Live Translation — Confirmed React Native SDK Integration Surface

Date: 2026-12-01
Status: API surface verified against LiveKit React Native 3.2.0 source. Integration remains unimplemented pending a test-room/device validation.

## Exact SDK confirmation

MEEi's `package.json` declares:
- `@livekit/react-native: ^3.2.0`
- `@livekit/react-native-webrtc: ^150.2.0`
- `livekit-client: ^2.25.0`

The official `@livekit/react-native` 3.2.0 package source confirms:

1. `LiveKitRoomProps` includes `connectOptions?: RoomConnectOptions`.
2. `RoomConnectOptions` comes from `livekit-client`.
3. `src/hooks.ts` re-exports `useRoomContext` and `RoomContext` from `@livekit/components-react`.
4. Therefore, inside the existing RN `LiveKitRoom`, the supported API surface is:
   - `connectOptions={{ autoSubscribe: false }}`
   - `useRoomContext()` inside a child component to access the room.
5. The SDK source also confirms that its `LiveKitRoom` passes `connectOptions` through to the underlying room connection.
6. LiveKit JS client `RemoteTrackPublication` exposes `setSubscribed(boolean)`; this is the control used for individual track subscriptions.

Official source references:
- https://github.com/livekit/client-sdk-react-native/blob/main/package.json (package version 3.2.0)
- https://github.com/livekit/client-sdk-react-native/blob/main/src/components/LiveKitRoom.tsx
- https://github.com/livekit/client-sdk-react-native/blob/main/src/hooks.ts
- https://docs.livekit.io/transport/media/subscribe/
- https://github.com/livekit/client-sdk-js/blob/main/src/room/track/RemoteTrackPublication.ts

## Important audio behavior

LiveKit's media subscription documentation explicitly states that audio playback begins automatically after subscription. No React Native `AudioTrack` visual component is needed for ordinary remote audio playback.

This confirms the earlier design: select the audio publication by its stable publication name and subscribe only to that one.

## Proposed React Native room setup

The existing viewer `LiveKitRoom` should be changed only after the isolated test passes:

```tsx
<LiveKitRoom
  serverUrl={credentials.url}
  token={credentials.token}
  connect={true}
  audio={false}
  video={false}
  connectOptions={{ autoSubscribe: false }}
  options={{ adaptiveStream: { pixelDensity: "screen" } }}
>
  <RoomTracks ... />
  <LiveTranslationAudioController
    selectedAudioTrackName={selectedAudioTrackName}
  />
</LiveKitRoom>
```

Do not apply this to the creator's publishing room. The creator must continue publishing original microphone audio and camera video unchanged.

## Controller behavior

Inside the room context:
- Listen for `RoomEvent.TrackPublished` so late-published tracks are handled.
- On room connection/reconnection, inspect already-published remote track publications.
- Subscribe to camera video publications required by the existing viewer UI.
- Subscribe to exactly one selected audio publication:
  - original creator microphone, or
  - one named translated track (language + voice).
- Keep all other audio publications unsubscribed.
- When the selection changes, request unsubscribe for the old audio publication and wait for its unsubscription confirmation before subscribing to the new one.
- Track subscription failures, missing publications, room disconnects and republished tracks; present an unavailable/retry state rather than allowing two audio tracks to play.
- Remove all event listeners on unmount/disconnect.

Suggested stable publication names:
- Original: retain creator's existing microphone publication name.
- Translated: `meei-translation-<language>-<male|female>`.

Do not depend on translated audio having a particular `Track.Source`; the server publisher may publish it as a microphone-kind audio track. Match translated streams by their explicit publication name and `Track.Kind.Audio`.

## Why implementation is still gated

The source-level API path is now verified, but MEEi's branch does not have a dependency lockfile in its root tree. The app's caret dependency range does not identify the exact resolved `livekit-client` patch version. The following still need a real Android test room:
- TrackPublished and TrackUnsubscribed event behavior on the exact resolved package set.
- Existing camera rendering when `autoSubscribe: false` is enabled.
- Initial track enumeration after room connection.
- Whether unsubscription confirmation is consistently delivered before switching to the next audio stream.
- Reconnect and rapid-selection behavior.
- Native audio route/session behavior on physical Android hardware.

## Test matrix before production integration

1. Creator publishes camera + original mic; viewer joins with manual subscriptions.
2. Viewer gets camera + original audio only.
3. A Hindi Male translated audio track appears; it remains silent until selected.
4. Viewer switches original -> Hindi Male; old audio stops before translated audio starts.
5. Viewer switches Hindi Male -> original with no overlap.
6. Hindi Female and English Male tracks appear; only the selected one plays.
7. Selected track is unpublished/re-published.
8. Viewer disconnects/reconnects while translation is selected.
9. Translation track is unavailable; UI offers retry and does not silently play two sources.
10. Verify CPU, network use, latency and perceived A/V sync on physical Android device.

## Safety and scope

- Keep creator's original mic track intact and always available as a selectable option.
- No personal voice cloning.
- No subtitles/captions.
- Only Male/Female default AI voice options.
- Do not enable any paid provider or incur costs without founder approval.
- No Supabase schema, Edge Function, token permissions, production room, or provider credentials changed by this document.
