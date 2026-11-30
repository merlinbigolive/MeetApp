# MEEi Live Translation — Camera Preservation Integration Gate

Status: design and verification gate only. No LiveKitRoom props or production room behavior are changed by this document.

## Current app baseline (verified in LiveBroadcastModal.tsx)

- The primary LiveKitRoom receives creator credentials when the owner starts a broadcast and viewer credentials when a viewer joins.
- The primary room currently uses `audio={isCreator}` and `video={isCreator}`, with no explicit `connectOptions`. These flags control local publishing; they do not disable remote audio subscriptions.
- `RoomTracks` currently calls `useTracks([Track.Source.Camera])` and renders the returned camera track references using `VideoTrack`.
- The optional PK opponent is a second LiveKitRoom using viewer credentials and a separate `OpponentTracks` component.
- Creator and viewer rooms share the same JSX component. A viewer-only subscription policy must never leak into the creator publisher room.

## Safe integration boundary

1. Keep the creator room on the current automatic-subscription behavior. Do not pass `autoSubscribe: false` to creator credentials.
2. For the primary viewer room only, evaluate `connectOptions={{ autoSubscribe: false }}` after verifying the installed SDK API and camera behavior on Android.
3. If auto-subscribe is disabled, add a room-scoped remote-video subscription manager. It must subscribe to every eligible remote Camera publication needed by the existing video layout, including publications already present when the viewer joins and publications announced later.
4. Keep the exclusive audio controller separate from camera management. Audio selection may switch between the original creator microphone and one translated audio publication; it must never unsubscribe camera tracks.
5. Apply the same viewer-only rule to the PK opponent room only after separately validating its camera rendering and teardown. The creator's own PK side must remain unchanged.
6. Scope both managers to the exact Room instance. On room replacement/disconnect, dispose listeners and pending work; a replacement Room must enumerate its own publications from scratch.

## Required event and lifecycle handling

- Enumerate already-published remote participant track publications after the room is connected.
- Listen for participant/track publication events so camera tracks published after connection are subscribed.
- Subscribe camera publications by their verified video kind/source; do not assume that a server-published translation audio track uses the microphone source.
- Handle unpublish, unsubscribe, subscription failure, participant departure, room disconnect, reconnect, and disposal.
- Deduplicate publication handling by stable track SID and room instance.
- Do not report a camera as available until LiveKit confirms the subscription through the SDK's track events.
- A failure or timeout must not leave stale listeners or permit an old Room to control the replacement Room.

## Verification gates before changing LiveBroadcastModal.tsx

- Confirm the actual resolved `@livekit/react-native` and `livekit-client` versions used by the Android build; package.json ranges alone do not prove the resolved versions.
- Confirm the installed SDK's `connectOptions`, `autoSubscribe`, RoomContext, RoomEvent and publication APIs against that exact resolved version.
- Android device test: creator publishes camera and microphone; viewer joins with manual subscriptions; creator camera appears and remains visible.
- Android device test: switch original audio → translated audio → original audio repeatedly; camera remains visible throughout and only one audio publication is active at a time.
- Android device test: camera track published after viewer joins is subscribed and rendered.
- Android device test: viewer reconnects; new Room camera publications are enumerated and rendered; old Room events do not affect the new Room.
- Android device test: PK two-room layout still renders both camera feeds and does not alter the creator's publisher room.
- Run unit tests, typecheck, and Android build checks before considering integration complete.

## Explicit non-goals

- This gate does not add a translation provider, create translated tracks, select a paid service, or activate provider credentials.
- This gate does not change creator publishing, PK room behavior, Supabase schema, production settings, or app navigation.
- No latency, language-count, voice-quality, or emotion-matching guarantee is implied.
