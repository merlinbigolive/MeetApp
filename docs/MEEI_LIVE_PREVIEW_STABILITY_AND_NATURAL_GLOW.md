# MEEi Live — Pre-Live Camera Preview, Stability and Natural Glow

Status: approved product requirement; implementation and device validation pending.

## User-facing behavior

- Before the creator taps **Start Live**, show a real-time front-camera preview with title/country controls and a clear Start Live action.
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

- LiveBroadcastModal.tsx currently renders the creator's Go Live form before credentials exist; it does not render a camera preview at that stage.
- The camera is first published after the creator presses Start Live and the app obtains LiveKit credentials.
- The primary LiveKitRoom uses audio={isCreator} and video={isCreator}. RoomTracks displays the local camera track and activates the Live session after it detects that track.
- No face-follow or auto-pan logic was found in the current LiveBroadcastModal.tsx.
- Current app uses Expo SDK 54, React Native 0.81, @livekit/react-native 3.2.x and @livekit/react-native-webrtc 150.x.
- Existing Live camera-effects design document requires a verified native frame-processing spike before face filters or background processing are integrated. Do not use browser-only LiveKit track processors in React Native.

## Engineering plan and safety gates

1. **Diagnose camera motion and facial distortion first:** inspect the exact resolved WebRTC/LiveKit native camera capturer, camera format/aspect ratio, rotation metadata, front-camera mirroring, sensor/orientation handling and any stabilization path. Reproduce on real Android phones with a stationary phone and face, then with the creator moving while the phone stays still. Determine whether symptoms come from metadata, sensor switching, camera hardware stabilization, incorrect scaling/cropping or app-side movement.
2. **Pre-Live preview lifecycle:** design a secure preview-token/session lifecycle that can publish a local preview without prematurely listing a Live session, starting heartbeat, or creating a discoverable live session. Reuse the same local camera track when transitioning to Live where the SDK permits; otherwise prove the transition does not flash, rotate, or restart unpredictably. Clean up camera/mic resources on cancel, permission denial, backgrounding and interruption.
3. **Fixed framing and natural movement:** disable any automatic subject-follow/reframing behavior if present in the native capture path. Keep portrait orientation, correct aspect ratio and stable crop. Verify smooth natural head/body movement without frame chasing, facial warping or dropped-frame bursts. Apply native stabilization only after capability checks and physical-device tests.
4. **Natural Glow:** verify a native-compatible, on-device processing path for the exact pinned React Native WebRTC version. Keep frames on-device; no third-party frame upload. Start with conservative exposure/brightness/white-balance adjustments. Any face-landmark effects require a separate validated tracking implementation and are not needed for this basic natural-brightness preset.
5. **Preview/publish parity:** verify that the processed camera output shown to the creator is the same output sent to LiveKit viewers. Do not implement a preview-only overlay that viewers never receive.
6. **Regression and device QA:** test front/back camera, rotation, portrait/landscape handling, phone held still, face moving while phone stays still, phone moving while face stays still, different natural face angles, low light, backlight, glasses, varied skin tones, camera/mic permission denial, incoming call interruption, app background/foreground, thermal throttling, weak network and long sessions. Verify creator preview and viewer output for stable framing, correct face proportions and smooth motion.
7. **Release gate:** typecheck, unit tests, Android standalone build and physical-device QA must pass. Do not mark complete from a UI mock or simulator-only result.

## Explicit non-goals

- No face tracking that moves the camera frame.
- No artificial skin whitening, face reshaping or identity-changing beauty effects.
- No third-party upload of raw camera frames.
- No changes to LiveKit token security, Supabase production schema, Live discovery activation, PK or existing creator controls without separately verified tests.
