# MEEi LIVE — Single-Voice and Echo-Control Acceptance Gate

Status: requirements and verification gate only. This document does not change LiveKit room behavior, Android audio configuration, or production services.

## Founder-approved user experience

- A viewer must hear the selected creator voice only once.
- Original creator audio and translated audio must never be audible simultaneously.
- With translation off, the viewer hears the original creator audio.
- With translation on, the viewer hears only the selected translated audio publication.
- Switching languages, voice style, or back to original audio must not create overlapping playback.
- Reconnection or republishing must not leave a stale audio track playing.
- Preserve the creator's original microphone publication; translation is a viewer-side choice.
- No subtitles or captions are part of this audio-selection requirement.

## Two different failure classes — test both

### 1. Duplicate media playback

This occurs when the viewer subscribes to or plays more than one audio publication, such as the original microphone plus a translated track, or two stale translated tracks.

Required safeguards:
- Keep the viewer's audio selection exclusive: original OR one translated publication OR silence.
- Register event confirmation before requesting a subscription transition.
- Wait for the old publication's `TrackUnsubscribed` confirmation before requesting the new publication subscription.
- Do not treat `setSubscribed()` returning as confirmation; it is only a request.
- If subscription or unsubscription confirmation fails or times out, fail closed, retire that Room, and create a fresh Room before accepting another selection.
- On track unpublish, participant departure, room disconnect, or reconnect, clear stale selection state and scope all listeners to the exact Room instance.
- Test rapid repeated selections and the sequence original → translated → original. At no point may two audio publications be selected as active.

### 2. Acoustic echo and speaker-to-microphone feedback

This occurs when sound played by the viewer's speaker is picked up again by a microphone, or when device audio routing / native audio processing produces audible echo. Exclusive LiveKit track selection alone does not solve this.

Required investigation and verification:
- Inspect the exact React Native WebRTC / LiveKit Android audio-session configuration and confirm which acoustic echo cancellation (AEC), noise suppression, and automatic gain control (AGC) processing is active in the shipped build.
- Do not claim Android AEC is enabled or effective until verified against the actual resolved SDK and device behavior.
- Check that app audio routing does not feed remote playback back into the local microphone capture path.
- Avoid changing creator microphone processing or audio-session mode without controlled listening tests; a change that suppresses echo must not unacceptably distort the creator's voice.
- Verify speakerphone playback at normal and high volume, earpiece routing, wired headset, and Bluetooth headset.
- Test with the creator speaking continuously while the viewer listens, including pauses, rapid speech, and loud/quiet passages.
- Check both ends of the call: the viewer must not hear their own delayed playback, and the creator must not hear their voice returned from the viewer as a delayed echo.

## Required acceptance tests before Live Translation is declared ready

1. Original audio only: one clean creator voice, no duplicate or delayed self-playback.
2. Translation audio only: original microphone is not simultaneously audible.
3. Switch original → translated → original repeatedly; no overlap, clicks severe enough to impair speech, or stale audio.
4. Rapidly change selected language/voice; only the latest requested publication becomes active after the previous one is confirmed unsubscribed.
5. Unpublish/re-publish translated audio; old publication is not left active.
6. Viewer disconnect/reconnect; the new Room starts with a clean subscription inventory and no audio from the retired Room.
7. Repeat tests on Android speaker, earpiece, wired headset, and Bluetooth.
8. Test with at least two physical Android devices and record device model, Android version, resolved SDK versions, audio route, and observed result.
9. Confirm creator camera remains visible while audio selection changes.
10. Run automated unit tests, typecheck, and Android build checks; separately record physical-device audio results.

## Release rule

Do not mark MEEi LIVE Translation ready, enable it for users, or claim “no echo” until both duplicate-playback safeguards and acoustic echo tests pass. If a route/device combination fails, surface a safe fallback and do not silently claim the audio is clean.

## Scope and safety

- This is a design/acceptance document only.
- No production LiveKit room props, Android native audio settings, Supabase schema, provider credentials, paid services, or production configuration are changed.
- No translation provider is selected or activated by this document.
