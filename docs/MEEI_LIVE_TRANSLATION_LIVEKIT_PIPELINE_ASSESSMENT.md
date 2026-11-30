# MEEi LIVE TRANSLATION — Existing Live Pipeline Assessment

**Branch:** `feature/premium-ludo-chess-games`  
**Status:** Repository inspection only; no streaming code changed  
**Purpose:** Record what the current LiveKit implementation can support and what must be designed/tested before translation is built.

## 1. Existing implementation confirmed in the branch

- `LiveBroadcastModal.tsx` connects creators and viewers through `@livekit/react-native`'s `LiveKitRoom`.
- The creator room enables local audio and video (`audio={isCreator}`, `video={isCreator}`); the creator's microphone is therefore part of the existing broadcast path.
- Viewers receive a server-issued room token with `canPublish: false` and `canSubscribe: true`.
- The Live screen starts and stops LiveKit's `AudioSession`.
- The current room UI calls `useTracks([Track.Source.Camera])` and renders video with `VideoTrack`.
- The LiveKit webhook persists room/participant lifecycle events through a Supabase RPC.
- The `livekit-control` Edge Function currently handles Live lifecycle, viewer join, heartbeat, moderation, chat membership and PK actions. No translation action or translation-provider integration exists.
- The current branch has no viewer language selector, male/female translated voice selector, translated audio track, or original/translated audio switching control.

## 2. Important architecture implication

The existing room already provides the foundation for real-time creator audio and viewer subscription. However, a translated track must not simply be added and broadcast indiscriminately: viewers need a deterministic way to receive exactly one audio programme at a time:

- **Original:** creator's source microphone audio.
- **Translated:** the selected target language in the selected default male or female AI voice.

The server/media layer must support track identity/metadata and controlled subscription or routing so that original and translated tracks do not play over one another. Verify the exact React Native LiveKit SDK APIs for remote audio subscription, track publication, and audio routing against the repository's pinned SDK versions before implementation.

## 3. Recommended room-level translation flow

1. Keep the creator's existing original audio/video publication unchanged.
2. A trusted server-side translation worker subscribes to creator audio, not a client-side API key.
3. For each target-language/voice combination that has active listeners, produce one shared translated audio output where the provider supports fan-out.
4. Publish or route that translated output as a distinct audio track associated with the live room.
5. Viewer selection switches between original audio and exactly one translated track. Do not interrupt the video or chat.
6. When the viewer returns to Original, stop receiving the translated track for that viewer. When no listeners remain for a language/voice output, stop its work after a safe grace period.

The translation worker must not require a separate paid translation session for every viewer if one room-level output can serve many listeners. Male/female selection may create separate output streams for a language; measure the actual provider session and media costs before launch.

## 4. Unresolved engineering decisions — do not guess

- Which translation provider/model is approved, based on quality, supported language pairs, latency, privacy terms and cost.
- Whether the selected provider can produce the required natural human-like male/female voices and preserve prosody/emotion in continuous speech; prove this with listening tests rather than marketing claims.
- Whether provider output can be published directly into the current LiveKit room from a server-side worker, or needs a separate egress/ingress/media bridge.
- Exact track subscription and mute/switch API in the installed `@livekit/react-native@^3.2.0` / `livekit-client@^2.25.0` versions.
- Supported language list after end-to-end validation.
- Translation cost budget, per-room cap, global cap, concurrency cap and rollout strategy.
- Creator disclosure/consent wording and audio retention policy.

## 5. Required test plan before enabling

- One creator publishes original audio/video; viewer hears original clearly.
- A viewer selects a translated language and male voice; only translated voice is audible.
- Switch to female voice; only the selected voice is audible.
- Switch to Original; translated audio stops and original audio resumes cleanly.
- Multiple viewers sharing the same language/voice receive one shared output where supported.
- Viewers choosing different languages/voices receive the correct distinct outputs without cross-talk.
- Test room join/leave, reconnect, network loss, provider failure, creator ending Live, and translation worker crash.
- Measure end-to-end latency, drift, voice naturalness, translation accuracy, audio dropouts, CPU/network use, and provider cost.
- Confirm existing original-only Live, PK, chat, moderation and viewer entry continue working when translation is disabled.

## 6. Current conclusion

The existing LiveKit integration is a viable starting point, but MEEi LIVE TRANSLATION is **not implemented**. The safest next step is a provider-neutral prototype/design for server-side audio ingest, translation output and LiveKit track routing, followed by a controlled test with no production rollout or paid API activation until the founder approves provider, cost and privacy details.
