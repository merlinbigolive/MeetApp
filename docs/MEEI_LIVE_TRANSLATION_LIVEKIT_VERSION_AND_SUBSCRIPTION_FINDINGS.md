# MEEi Live Translation — LiveKit SDK Version and Subscription Findings

Status: source-backed compatibility notes. This is not an Android runtime certification and does not authorize changing production LiveKitRoom behavior.

## MEEi dependency evidence

The current package.json declares:
- `@livekit/react-native`: `^3.2.0`
- `@livekit/react-native-webrtc`: `^150.2.0`
- `livekit-client`: `^2.25.0`

The inspected repository tree contains no npm, Yarn, pnpm, or Bun lockfile. Therefore the exact resolved versions used by an Android build cannot be established from the repository snapshot. A caret range is not an exact pin. Do not describe the app's installed versions as confirmed until the build's resolved dependency graph or a committed lockfile is available.

## Official SDK/API findings

The LiveKit React Native package source identifies `@livekit/react-native` version 3.2.0. The earlier source inspection of its LiveKitRoom component showed a `connectOptions` prop passed through to the room connection. This confirms the documented API shape for that package release, but does not prove MEEi currently resolves exactly that release.

LiveKit JS Client SDK v2.25.0 reference documents:
- `RoomEvent.TrackPublished`: only fires for tracks published after the local participant joined; it does not replay already-published tracks.
- `RoomEvent.TrackSubscribed`: confirms the local participant has successfully subscribed and provides the remote track, publication and participant.
- `RoomEvent.TrackSubscriptionFailed`: subscription failure notification.
- `RoomEvent.TrackUnpublished` and `RoomEvent.TrackUnsubscribed`: lifecycle notifications for removing stale track state.
- `RemoteTrackPublication.setSubscribed(boolean)`: requests subscription state; the call itself is not a completion acknowledgement.

LiveKit's track-subscription guide states that `autoSubscribe` defaults to true. With `autoSubscribe: false`, the client must explicitly subscribe to required publications. Existing publications must be enumerated separately because TrackPublished does not fire retroactively.

## Consequences for MEEi implementation

1. Do not disable automatic subscription on the creator's publishing room.
2. A viewer-only manual subscription mode is incomplete unless it explicitly handles both:
   - publications already present on remote participants at join/reconnect; and
   - future TrackPublished events.
3. Preserve every required camera publication independently of the exclusive audio selection controller.
4. Use TrackSubscribed as confirmation before rendering subscription-ready state. Do not interpret setSubscribed() returning as success.
5. Handle TrackSubscriptionFailed, TrackUnpublished, TrackUnsubscribed, participant departure and room disconnect.
6. The PK opponent is a separate viewer Room and needs its own separately scoped camera subscription lifecycle. Do not alter the creator-side PK room.
7. Event listeners must be registered early enough not to miss events during connection; initial publication enumeration is still required after connection for pre-existing tracks.
8. A reconnect must rebuild the subscription inventory from the new Room instance. Do not reuse publications or track SIDs from the retired Room.

## Required before app integration

- Obtain an exact dependency resolution from the Android build (or add a project-approved lockfile in a separately reviewed change).
- Validate the resolved React Native LiveKit and JS client versions together.
- Confirm the React Native wrapper's RoomContext and event API for those exact resolved versions.
- Add isolated unit tests for initial-publication enumeration, future publications, duplicate events, unsubscribe/unpublish, participant departure, disconnect and disposal.
- Perform Android device tests for primary viewer camera, translation audio switching, reconnect, and two-room PK layout.
- Only after those gates pass should `LiveBroadcastModal.tsx` receive viewer-only `connectOptions`.

## Sources

- LiveKit React Native package metadata: https://github.com/livekit/client-sdk-react-native/blob/main/package.json
- LiveKit JS Client SDK v2.25.0 RoomEvent reference: https://docs.livekit.io/reference/client-sdk-js/enums/RoomEvent.html
- LiveKit JS Client SDK v2.25.0 RemoteTrackPublication API: https://docs.livekit.io/reference/client-sdk-js/classes/RemoteTrackPublication.html
- LiveKit track subscription guide: https://docs.livekit.io/transport/media/subscribe/
- LiveKit track management guide: https://docs.livekit.io/intro/basics/rooms-participants-tracks/tracks/
