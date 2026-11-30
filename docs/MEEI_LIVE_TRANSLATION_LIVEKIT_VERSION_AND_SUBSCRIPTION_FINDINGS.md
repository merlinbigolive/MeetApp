# MEEi Live Translation — LiveKit SDK Version and Subscription Findings

Status: source-backed compatibility notes. This is not an Android runtime certification and does not authorize changing production LiveKitRoom behavior.

## MEEi dependency evidence

The current package.json declares:
- `@livekit/react-native`: `^3.2.0`
- `@livekit/react-native-webrtc`: `^150.2.0`
- `livekit-client`: `^2.25.0`

The inspected repository tree contains no committed npm, Yarn, pnpm, or Bun lockfile. However, GitHub Actions run **#545** (run ID `46513400017`, built from commit `ac4f487233288418f694b79e5801ab79dc3f1acc`) generated and uploaded a temporary `package-lock.json` artifact named `meei-npm-lockfile`. Inspection of that exact CI artifact confirmed these resolved versions for that run:

- `@livekit/react-native`: **3.2.0**
- `@livekit/react-native-webrtc`: **150.2.0**
- `@livekit/react-native-expo-plugin`: **1.2.0**
- `livekit-client`: **2.26.0**

This is stronger than the declared caret ranges, but the generated lockfile was an ephemeral CI artifact, not a committed dependency lock. The app's source still does not pin this complete dependency graph. Because the following commit only changed SQL/test files and did not change package manifests, these resolutions are relevant evidence for the current feature branch; a later dependency change or rebuild may resolve differently.

## Official SDK/API findings

The LiveKit React Native package source identifies `@livekit/react-native` version 3.2.0. The earlier source inspection of its LiveKitRoom component showed a `connectOptions` prop passed through to the room connection. This confirms the documented API shape for that package release, but does not prove MEEi currently resolves exactly that release.

The checked-in source currently imports `RoomEvent` from `livekit-client`. The available official event reference documents the following contract (the CI lockfile resolves JS client 2.26.0, while the published reference page surfaced during this review is v2.25.0; the minor-version difference must be treated as a remaining exact-version verification item):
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

- Preserve the CI-generated lockfile artifact for any later dependency comparison; decide separately whether to commit a project-approved lockfile.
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
