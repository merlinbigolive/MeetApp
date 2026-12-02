# MEEi Live — Pre-Live Camera Preview, Stability and Natural Glow

Status: approved product requirement; immersive full-screen pre-Live creator preview and same-track publication are implemented on PR #17; camera stability diagnosis, Android build and physical-device validation remain pending.

## User-facing behavior

- When the creator taps **Start Live**, first connect the camera to LiveKit and verify that the room is connected and the creator's local camera track is published. Only then show a centered, smoothly scaling and fading **3 → 2 → 1** countdown (one second per number). Activate Live discovery only after the countdown completes. If the room disconnects or the local camera track disappears before completion, cancel the countdown and do not activate the broadcast. The server independently verifies the creator's published video track when activation is requested.

- Before the creator taps **Start Live**, show a real-time front-camera preview with title/country controls and a clear Start Live action.
- The full-screen creator camera preview must be edge-to-edge in portrait mode, with premium controls layered over the camera image. Do not constrain the camera to a small fixed-height card or rounded preview window. Keep title, home-country, camera status, close and Go Live controls readable without covering the creator's face unnecessarily.
- Use aspect-ratio-preserving fill for the full-screen preview; never stretch or squash the camera image. Verify crop and face placement on the actual device and compare preview framing with the published stream.
- The preview must use the same camera, orientation, crop, mirror behavior and visual processing intended for the outgoing Live stream. Avoid a preview that looks different from what viewers receive.
- Camera framing must remain fixed. Do not implement face-follow, auto-pan, auto-reframe, subject tracking that moves the frame, or any automatic camera movement.
- Keep the preview level and correctly oriented when the phone is held still. Handle Android sensor/orientation changes without unexpected rotation, sideways drift, jumps or crop shifts.
- The creator must be able to move naturally and smoothly within the fixed camera frame. Normal head/body movement must not cause stutter, freezes, sudden jumps, rubbery warping, stretching or unstable crop changes. Do not move the camera frame to follow the creator.
- Preserve natural facial geometry and proportions. The camera pipeline must not stretch, squash, skew or pull one side of the face. Correct aspect ratio, orientation, mirroring and crop handling; do not use a beauty effect to reshape facial features or conceal natural asymmetry.
- Keep the creator's face naturally composed in the frame at preview start, while allowing the creator to move freely within the fixed frame. Do not continuously recenter the face by shifting or zooming the camera.
- Use device/native optical or electronic video stabilization only when the exact camera/OS/device path supports it and it does not introduce visible crop jumps, face warping or latency. Do not claim that every phone supports hardware stabilization.
- If reliable stabilization is unavailable, preserve a steady fixed frame; do not add a software effect that makes the image wobble or distort. Offer a clear original-camera fallback.
- Default to a subtle **Natural Glow** look in preview and on the published stream: slightly lift face exposure/brightness, gently balance white levels, retain natural skin tone and visible skin texture. Never whiten complexion unnaturally, blur away texture, reshape facial features or change identity.
- The default filter is ON when supported. Provide an explicit Original / Effects Off option. Do not force users to select a filter before going Live.
- If lighting, camera capability, thermal state or processing confidence is poor, gracefully reduce/disable processing and retain the original camera feed.

## Current verified app baseline

- LiveBroadcastModal.tsx renders a creator camera preview before credentials exist; this preview is created before Start Live is tapped.
- The preview is captured with LiveKit's `createLocalVideoTrack()` and the exact same `LocalVideoTrack` is manually published after the room connects.
- `LiveKitRoom video={false}` prevents the room from creating a second camera capture; the room still publishes creator audio as before.
- RoomTracks displays the local published camera track and activates the Live session only after it detects that track; the existing server independently verifies the creator's published video.
- No face-follow or auto-pan logic was found in the current LiveBroadcastModal.tsx.
- Current app uses Expo SDK 54, React Native 0.81, @livekit/react-native 3.2.x and @livekit/react-native-webrtc 150.x.
- Existing Live camera-effects design document requires a verified native frame-processing spike before face filters or background processing are integrated. Do not use browser-only LiveKit track processors in React Native.
- The repository is an Expo managed/prebuild project: app.json includes the LiveKit Expo and WebRTC config plugins, while the inspected branch has no committed android/ native project directory.
- No npm/yarn/pnpm lockfile is committed on this branch. The standalone APK workflow currently generates package-lock.json during CI before running npm ci. Therefore package.json semver ranges do not establish the exact resolved native WebRTC/LiveKit implementation used in a particular build.

## Engineering plan and safety gates

1. **Reproducible native baseline first:** capture the exact resolved versions of @livekit/react-native, @livekit/react-native-webrtc, livekit-client, react-native-webrtc and their native WebRTC artifact from the same successful Android build. Preserve the generated dependency lockfile as a build artifact or commit a reviewed lockfile before selecting a native frame-processing integration. Do not upgrade WebRTC/LiveKit as part of a camera fix without a separate compatibility review.
2. **Diagnose camera motion and facial distortion:** inspect the exact resolved WebRTC/LiveKit native camera capturer, camera format/aspect ratio, rotation metadata, front-camera mirroring, sensor/orientation handling and any stabilization path. Reproduce on real Android phones with a stationary phone and face, then with the creator moving while the phone stays still. Determine whether symptoms come from metadata, sensor switching, camera hardware stabilization, incorrect scaling/cropping or app-side movement.
3. **Pre-Live preview lifecycle:** design a secure preview-token/session lifecycle that can publish a local preview without prematurely listing a Live session, starting heartbeat, or creating a discoverable live session. Reuse the same local camera track when transitioning to Live where the SDK permits; otherwise prove the transition does not flash, rotate, or restart unpredictably. Clean up camera/mic resources on cancel, permission denial, backgrounding and interruption.
4. **Fixed framing and natural movement:** disable any automatic subject-follow/reframing behavior if present in the native capture path. Keep portrait orientation, correct aspect ratio and stable crop. Verify smooth natural head/body movement without frame chasing, facial warping or dropped-frame bursts. Apply native stabilization only after capability checks and physical-device tests.
5. **Native processing spike:** verify a supported Android frame-processing hook in the exact resolved React Native WebRTC version. Build a minimal pass-through processor first (no visual changes), measure frame cadence/latency and verify that the resulting track still publishes through LiveKit. Only then prototype conservative Natural Glow. Keep frames on-device; no third-party frame upload.
6. **Preview/publish parity:** verify that the processed camera output shown to the creator is the same output sent to LiveKit viewers. Do not implement a preview-only overlay that viewers never receive.
7. **Regression and device QA:** test front/back camera, rotation, portrait/landscape handling, phone held still, face moving while phone stays still, phone moving while face stays still, different natural face angles, low light, backlight, glasses, varied skin tones, camera/mic permission denial, incoming call interruption, app background/foreground, thermal throttling, weak network and long sessions. Verify creator preview and viewer output for stable framing, correct face proportions and smooth motion.
8. **Release gate:** typecheck, unit tests, Android standalone build and physical-device QA must pass. Do not mark complete from a UI mock or simulator-only result.

## External SDK research (checked 2026-12-01)

- LiveKit's React Native SDK v3.2.0 documentation describes the high-level LiveKitRoom / video camera-publishing path, but the reviewed React Native quickstart does not document a public per-track native video-frame processor hook. Treat this as not yet verified in the app's exact resolved dependency, not as proof that no lower-level extension exists.
- LiveKit's Android-native SDK does document createVideoTrack(..., videoProcessor: VideoProcessor?). That is an Android SDK API, not automatically callable from this React Native app. A custom bridge or supported RN-WebRTC extension would be needed, and must be proven against the exact resolved native WebRTC build before adoption.
- The published @livekit/react-native-webrtc package is a LiveKit-specific WebRTC fork. Native changes must use its matching prefixed WebRTC symbols and matching artifacts; do not copy examples written for the upstream org.webrtc package without checking the exact release.
- Do not adopt third-party beauty/effects packages merely because they advertise LiveKit support. Review licensing, data handling, frame processing location, supported SDK versions, app-size impact, performance, and whether the processed track is exactly the one published.
- Research references:
  - LiveKit React Native SDK v3.2.0: https://docs.livekit.io/reference/client-sdk-react-native/
  - LiveKit React Native quickstart: https://docs.livekit.io/transport/sdk-platforms/react-native/
  - LiveKit Android native createVideoTrack API: https://docs.livekit.io/reference/client-sdk-android/livekit-android-sdk/io.livekit.android.room.participant/-local-participant/create-video-track.html
  - LiveKit React Native WebRTC package: https://www.npmjs.com/package/@livekit/react-native-webrtc
  - Official React Native SDK source: https://github.com/livekit/client-sdk-react-native

## React Native API boundary clarification (2026-12-01)

- LiveKit's SDK comparison explicitly lists React Native under the high-level camera publishing APIs; its low-level raw-frame source API is listed for Rust, Python, C++, Node.js and Unity, not React Native. This reinforces that an Android-native VideoProcessor API cannot be assumed to be exposed by the React Native SDK.
- Therefore the first prototype must prove a supported extension point in the exact RN WebRTC fork. If no supported hook exists, the work requires a carefully scoped native integration rather than a JS-only track processor. Any proposal must account for camera ownership (one active camera capturer), preview rendering, outgoing publication, lifecycle cleanup and Android/iOS parity.
- Do not integrate a separate camera/effects SDK that opens the camera independently while LiveKit's capturer is active; that can create camera-device contention. Prefer a single camera owner and one well-defined processed track path.
- Additional reference: LiveKit video track API-level comparison: https://docs.livekit.io/robotics/media/video/video-tracks/
## Exact Android WebRTC binary provenance (verified 2026-12-02)

- The resolved Android WebRTC artifact used by the app's captured dependency tree is `io.github.webrtc-sdk:android-prefixed:150.7871.04` (the app dependency package is `@livekit/react-native-webrtc 150.2.0`).
- The upstream `webrtc-sdk/android` release tag `v150.7871.04` points to Android wrapper commit `1d6a68a74162d3f218f9681d49c6b5eef8f02800`.
- The corresponding `webrtc-sdk/webrtc-build` release commit `717ec1dc5a94389d691e09cccaf3d7b3364fb4b7` updates `build/VERSION`, explicitly recording `WEBRTC_VERSION=150.7871.04` and `WEBRTC_COMMIT=a545de45259b47dfac5f3635863e47cb601f1bb2`.
- This gives us the exact upstream WebRTC source revision associated with the precompiled Android artifact. It does **not** yet prove which Camera2 stabilization code is in that revision: the matching `Camera2Session.java` source could not be retrieved and inspected in this investigation.
- Do not infer active OIS/EIS from the version mapping alone. Next gate: inspect `Camera2Session.java` at `a545de45259b47dfac5f3635863e47cb601f1bb2`, then verify runtime camera characteristics and active capture results on supported physical devices before any native patch.
- Provenance references:
  - Android release: https://github.com/webrtc-sdk/android/releases/tag/v150.7871.04
  - Build metadata commit: https://github.com/webrtc-sdk/webrtc-build/commit/717ec1dc5a94389d691e09cccaf3d7b3364fb4b7
  - Exact WebRTC source revision: https://github.com/webrtc-sdk/webrtc/commit/a545de45259b47dfac5f3635863e47cb601f1bb2

## Conservative camera capture baseline (PR #17)

- The creator preview now requests a 1280×720 source at 30 fps from the front camera through LiveKit `VideoCaptureOptions`; the exact same track is still published to the room.
- This is a capture request, not a guarantee: Android camera hardware/driver may negotiate a different format or frame cadence. It does not itself provide optical/electronic stabilization and does not prove that face drift is fixed.
- The 30 fps target is intentionally conservative for sustained real-time streaming on mid-range Android hardware. Verify actual negotiated dimensions/frame cadence, device temperature, frame drops and viewer parity on the target Samsung phone before considering this stable.
- If the device produces a worse image or unstable cadence, revert to its native default capture format rather than forcing unsupported constraints.

## Next engineering action

- Obtain a reproducible install/build result from the exact PR head and preserve the generated lockfile plus dependency tree as CI artifacts. Record resolved versions for @livekit/react-native, @livekit/react-native-webrtc, livekit-client, React Native WebRTC native artifacts, and Expo config plugins.
- Inspect the resolved React Native WebRTC TypeScript declarations and Android native sources for any supported frame processor registration/attachment API. If none exists, prepare a separate, minimal native bridge design proposal with explicit Android/iOS parity and lifecycle requirements. Do not begin a beauty-filter implementation until this gate passes.
- Build a no-op/pass-through prototype first. It must leave every frame visually unchanged while proving camera capture, frame callback cadence, orientation, preview rendering, outgoing LiveKit publication, teardown, and no frame leaks. Only after this succeeds may a subtle brightness-only Natural Glow prototype begin.

## Explicit non-goals

- No face tracking that moves the camera frame.
- No artificial skin whitening, face reshaping or identity-changing beauty effects.
- No third-party upload of raw camera frames.
- No changes to LiveKit token security, Supabase production schema, Live discovery activation, PK or existing creator controls without separately verified tests.

## Pre-Live preview — verified same-track architecture (2026-12-01)

The exact app source and LiveKit SDK surface have now been checked for a no-second-camera preview path.

### Verified facts

- The app calls `registerGlobals()` from `@livekit/react-native` at startup in `index.js`, before rendering the app.
- The app's previously captured Android dependency resolution was `@livekit/react-native 3.2.0`, `@livekit/react-native-webrtc 150.2.0`, and `livekit-client 2.26.0`. The branch still does not commit a lockfile, so every release build must preserve its generated lockfile/artifact to make this reproducible.
- LiveKit JS client 2.26.0 exports `createLocalVideoTrack()`, which creates a `LocalVideoTrack` through the registered WebRTC `getUserMedia` path.
- `LocalVideoTrack.mediaStream` is available to the React Native renderer. LiveKit's own React Native `VideoTrack` implementation renders that stream through `RTCView` from `@livekit/react-native-webrtc` using `mediaStream.toURL()`.
- The React Native SDK exports `useRoomContext()`; the underlying LiveKit `LocalParticipant.publishTrack(track)` API is available.
- The server's existing `livekit-control` `start` action creates a temporary LiveKit room and publish token but does **not** insert a `live_sessions` row. The existing `activate` action inserts the discoverable Live session only after it independently verifies that the creator has published a video track.
- The current app's `index.js` already registers LiveKit globals; no new camera package or second camera SDK is needed.

### Preferred implementation sequence

1. When the creator opens Go Live, create one front-camera `LocalVideoTrack` with the verified LiveKit client API and render its `mediaStream.toURL()` through the SDK's supported React Native `RTCView`. Keep the title/country controls visible alongside the preview.
2. Do not call the server `start` action merely to show the preview. This avoids creating an unused room while the creator is still checking framing.
3. When the creator taps **Start Live**, call the existing `livekit-control` `start` action and connect `LiveKitRoom` with `video={false}`. This is essential: the room must not auto-create a second camera track.
4. After the room connects, publish the already-previewed `LocalVideoTrack` through `room.localParticipant.publishTrack(previewTrack)`. Set/verify its source as `Track.Source.Camera` before publishing so the existing server camera-publication check recognizes it.
5. Keep that exact track alive and rendered during the transition. Do not stop/recreate it between preview and publishing. The existing centered 3–2–1 countdown begins only after the same track is confirmed in the connected room; server activation remains the final gate.
6. Stop the preview track on cancel, modal close, camera permission failure, failed room setup, or final Live teardown. If Start Live fails before activation, preserve a usable preview and provide a safe retry; if the user closes during an in-flight request, cancel any room returned by the server.
7. Keep microphone capture separate from the preview: request/publish microphone only after Start Live. A microphone failure must be shown clearly and must not cause a second camera capture.

### Implementation and release gates

- The API surface is verified from LiveKit's React Native 3.2.0 source and LiveKit JS client 2.26.0 source, but the full lifecycle has **not** yet been implemented or tested on a physical Android device.
- Before calling the feature complete, prove on a real Android phone that the camera opens once, preview is smooth, the same track is published without a camera restart/flash/rotation/crop jump, the preview is stopped on every exit path, and a viewer receives the same framing.
- Add regression tests for permission denial, Start Live request failure, room-connect failure, publish failure, double-tap protection, closing during an in-flight request, disconnect during countdown, retry after activation failure, and cleanup after Live ends.
- Do not add a camera/effects package, native camera bridge, face tracking, or Natural Glow processing as part of this preview integration. Those remain separate gated work.
- No Supabase schema, Edge Function, deployed backend, or production Live session behavior was changed by this API verification.

## Pre-Live preview implementation status (2026-12-01)

Implemented on PR #17 in `LiveBroadcastModal.tsx`:

- Start Go Live opens a camera capture preview before the user taps Start Live.
- Camera readiness gates the Start Live button; capture/permission errors expose a retry action.
- The preview is captured through `createLocalVideoTrack()` from LiveKit's client SDK and rendered through the React Native WebRTC `RTCView` primitive used by LiveKit's own `VideoTrack` component.
- On room connection, the exact preview track is manually published through `room.localParticipant.publishTrack(previewTrack)`.
- The room is configured with `video={false}` so LiveKit does not automatically open another camera capturer.
- Existing countdown logic still waits for the published local camera track and room connection before running 3 → 2 → 1; the server independently verifies the published creator video track before creating the discoverable Live session.
- Camera capture is stopped when the creator closes the Go Live flow or ends the broadcast. A pending camera capture request is discarded if the modal lifecycle changes.

**Not yet verified:** TypeScript/Expo CI, Android standalone APK build, physical Samsung Android camera preview, single-camera ownership, same-track continuity through connect/publish, actual viewer framing, and teardown under interruptions. Source-level checks are not substitutes for device QA.



## Full-screen preview implementation update (PR #17)

- The creator's pre-Live camera preview now renders edge-to-edge as the full-screen background rather than the previous fixed 330-pixel rounded preview card.
- Premium close/status controls are layered at the top; Live title, home-country information and Go Live action are layered at the bottom with Android safe-area insets.
- The preview uses aspect-ratio-preserving `objectFit="cover"`; this fills the portrait display without geometrically stretching the face, but it may crop image edges. Device-level face placement and preview-to-viewer parity still require physical QA.
- This UI change does **not** claim to fix camera shake, face drift, sensor/orientation instability, camera hardware stabilization, or frame pacing. Those require capture-path diagnosis and real-device testing.


## Exact React Native WebRTC Android capture-path inspection (2026-12-02)

The app's current declared dependency is `@livekit/react-native-webrtc: ^150.2.0`. The published 150.2.0 release source was inspected at LiveKit's signed release commit `dd84524980c6bb6253095f1b64cc16ddad85449c` (release commit message: `release: 150.2.0`).

### Verified source findings

- The package's Android `GetUserMediaImpl.getCameraEnumerator()` selects `Camera2Enumerator` when `Camera2Enumerator.isSupported(reactContext)` returns true; otherwise it selects `Camera1Enumerator(false)`.
- `CameraCaptureController` creates the selected camera capturer through the enumerator and starts it using only target width, height and frame rate.
- The React Native Android capture controller does not expose a JS/native option for Android `CaptureRequest.CONTROL_VIDEO_STABILIZATION_MODE`, `LENS_OPTICAL_STABILIZATION_MODE`, or a readout of the active `CaptureResult` stabilization mode.
- The package's Android Gradle file depends on `io.github.webrtc-sdk:android-prefixed:150.7871.04`. This is a precompiled WebRTC Android artifact; the checked package repository does not contain the matching Camera2Session implementation source. Do not infer the internal Camera2Session defaults from the React Native wrapper alone.
- Consequently, the app's 1280×720@30fps `createLocalVideoTrack()` request does not enable or prove EIS/OIS. It only requests a capture format/cadence. The exact native Camera2 session behavior still needs inspection or runtime evidence.

### Stabilization implementation gate

1. Obtain and inspect the exact `android-prefixed:150.7871.04` source/build provenance (or a source-matched WebRTC SDK revision) before changing Camera2 internals.
2. Determine whether the WebRTC Camera2 capturer's actual output surface path supports the device's `ON` or `PREVIEW_STABILIZATION` mode. Android's documented guaranteed 1080p30 stabilization case is specifically for MediaRecorder/MediaCodec output targets; it must not be assumed for WebRTC's SurfaceTexture path.
3. If a native fork is required, add capability detection and configure a supported mode before capture-session creation. Do not blindly enable EIS and OIS together; Android warns they can interact undesirably.
4. Read actual capture-result metadata where the native pipeline allows it. Treat a requested mode as unverified until the device reports it active.
5. Keep Camera1 fallback and unsupported-device behavior safe. Never crash or prevent Live if stabilization is unavailable.
6. Test preview and remote viewer output on the Samsung Galaxy A14 5G first, then a representative device matrix. The A14's front-camera support must be measured, not assumed.

### Source references

- LiveKit React Native WebRTC 150.2.0 release: https://github.com/livekit/react-native-webrtc/commit/dd84524980c6bb6253095f1b64cc16ddad85449c
- Android wrapper source: https://github.com/livekit/react-native-webrtc/blob/dd84524980c6bb6253095f1b64cc16ddad85449c/android/src/main/java/io/livekit/reactnative/webrtc/GetUserMediaImpl.java
- Android camera controller: https://github.com/livekit/react-native-webrtc/blob/dd84524980c6bb6253095f1b64cc16ddad85449c/android/src/main/java/io/livekit/reactnative/webrtc/CameraCaptureController.java
- Android native dependency declaration: https://github.com/livekit/react-native-webrtc/blob/dd84524980c6bb6253095f1b64cc16ddad85449c/android/build.gradle
- Android stabilization mode and output-target limitations: https://developer.android.com/reference/android/hardware/camera2/CaptureRequest#CONTROL_VIDEO_STABILIZATION_MODE
- Android reported active stabilization mode: https://developer.android.com/reference/android/hardware/camera2/CaptureResult#CONTROL_VIDEO_STABILIZATION_MODE

**Current decision:** no stabilization toggle or native patch has been committed yet. The verified React Native bridge does not expose the required control, and the exact WebRTC AAR internals plus target-device capabilities are not yet verified. A speculative patch here could destabilize camera capture across Android devices.
