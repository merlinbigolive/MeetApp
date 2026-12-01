# MEEi Live Translation — LiveKit Bridge Feasibility

Date: 2026-12-01
Status: Technical design/research only. No provider selected, no code path implemented, no credentials or billing activated.

## 1. Confirmed product behavior

- Creator's original LiveKit microphone/video publication remains unchanged.
- Viewer can choose Original or Translated audio.
- Exactly one programme is audible at a time.
- Viewer selects a target language and one default voice style: Male or Female.
- No subtitles/captions in the viewer experience.
- Do not clone the creator's personal voice.
- Multiple viewers should share one translated programme for each active target-language + voice-style pair whenever provider terms and API capabilities permit.
- No paid usage without founder approval.

## 2. LiveKit bridge is supported at the server-SDK level

LiveKit's official raw-media documentation describes:
- Subscribing to a participant's audio track and consuming audio frames through an AudioStream.
- Processing those frames in a server-side application.
- Creating an AudioSource and LocalAudioTrack.
- Publishing that generated track into the room so subscribed participants receive it.

This supports the proposed high-level bridge:

Creator mic track -> translation worker -> provider -> decoded/resampled audio frames -> LiveKit AudioSource -> distinct translated LocalAudioTrack -> many viewers.

Important: this confirms the general server-side media primitives, not a finished MEEi implementation. The worker language/runtime, codec/sample-rate conversion, timestamps, buffering, reconnects, and actual provider streaming protocol still require a proof of concept.

Official reference:
- https://docs.livekit.io/transport/media/raw-tracks/

## 3. Provider-specific bridge findings

### Azure Live Interpreter

Official documentation confirms:
- Automatic source-language identification.
- Speech-to-speech translation with low-latency positioning.
- Natural speech output intended to preserve speaker style and tone.
- Prebuilt voices and personal voice are supported.
- SDK exposes a synthesizing event with audio bytes.

Open technical gaps:
- The published sample writes each synthesis event's audio bytes to a separate WAV file. That sample alone does not establish bounded-latency frame streaming suitable for direct LiveKit publication.
- The documented example sets voice_name to personal-voice after personal-voice access. This is not the MEEi-approved approach. MEEi needs two ordinary prebuilt/default voice options, one Male and one Female.
- The documentation inspected does not establish that the Live Interpreter path exposes a stable selectable male/female prebuilt voice pair for every target language.
- Must verify audio encoding/sample rate, whether synthesis callbacks are incremental enough for real-time playback, and supported regions/language pairs.

Decision: keep Azure as a strong technical candidate for emotion/style preservation, but do not approve it until the exact prebuilt Male/Female controls and streaming behavior are proven.

Official reference:
- https://learn.microsoft.com/en-us/azure/ai-services/speech-service/how-to-use-live-interpreter

### Zoom Interpreter API

Official public product documentation currently says:
- Interpreter API is in Preview.
- Live audio is sent over a secure WebSocket and translated speech is returned near real time.
- Nine languages are advertised: English, Arabic, Simplified Chinese, French, German, Italian, Japanese, Portuguese, and Spanish.
- A male and female AI voice are advertised for each supported language.
- Public pricing is listed as $2 per hour, with usage measured by total audio duration processed during the billing period.

Open technical gaps:
- The exact WebSocket message schema, audio input/output formats, voice-selection parameter values, chunk timing, and session lifecycle have not yet been verified from an accessible developer reference.
- Need written confirmation of API availability/preview access, production SLA, redistribution/fan-out rights, concurrency/rate limits, regional availability, retention, and billing granularity.
- Need prove one provider session can feed one MEEi language+voice programme that is republished through LiveKit to multiple viewers.
- Nine languages may be too limited for MEEi's longer-term global ambition.

Decision: Zoom is currently the clearest documented match for selectable Male/Female voices, but Preview status and limited language coverage are significant launch risks.

Official reference:
- https://www.zoom.com/en/products/ai-services/interpreter-api/

### OpenAI Realtime Translation

Keep as a comparison candidate only. Current public translation-session configuration inspected earlier did not document the required Male/Female voice selection. Do not add a separate TTS stage unless its added latency, cost, licensing, emotion quality, and audio synchronization are measured and approved.

Official references:
- https://developers.openai.com/api/docs/guides/realtime-translation
- https://developers.openai.com/api/docs/models/gpt-realtime-translate

## 4. Proposed LiveKit room topology

For each active live room:
- Existing creator participant publishes original microphone and camera tracks.
- A trusted translation worker joins as a server-side participant with permission to subscribe to the creator's audio and publish translation tracks.
- Translation worker creates at most one output session per active (target language, voice style) pair, where the provider supports fan-out.
- Each output is published with stable metadata/name, for example: translated_audio:hi:male.
- Viewers use selective track subscription. They receive original audio by default, and subscribe to only their selected translated output when they switch.
- Viewer must unsubscribe/mute the previous programme before enabling the new one; client state must enforce one audible programme.
- Worker tracks active listener counts and closes unused provider sessions after a short configurable grace period.
- Worker must never publish translated speech into the creator's microphone track or mix original and translated programme together.

This room topology is a proposal, not yet validated against the pinned React Native SDK or MEEi token policy.

## 5. Cost model to measure before pilot

For one Live room, define:
- L = number of distinct target languages requested.
- V = number of voice styles requested per language (maximum 2).
- P = number of viewers.
- D = translated source audio duration.
- C_provider = provider price per processed audio minute/hour.
- C_worker = compute, bandwidth, and LiveKit participant/egress costs.

Target provider sessions should scale with active unique language/voice pairs (up to L × V), not P. However, this is only achievable if provider output can be shared and republished legally and technically. A provider's price unit and billing rules must be checked before forecasting.

Zoom's public page lists $2/hour; Azure pricing and exact applicable meter remain to be checked. Do not calculate a production budget from marketing prices alone.

## 6. Mandatory proof-of-concept sequence

1. Verify exact current MEEi LiveKit React Native SDK version and its selective subscription/unsubscribe APIs.
2. Create a local-only worker test using prerecorded audio; no production credentials.
3. Confirm worker can subscribe to a creator test track and read frames.
4. Verify provider can accept streaming audio and return incremental audio chunks with a documented selectable Male/Female voice.
5. Publish those chunks as a distinct LiveKit audio track.
6. Connect two test viewers and prove both can hear the same shared translated output.
7. Verify switching Original <-> Translated never results in overlap, echo, or doubled audio.
8. Measure end-to-end latency, drift, jitter, CPU, bandwidth, provider minutes, and reconnect recovery.
9. Repeat with two languages and both voice styles, then simulate 10, 100, and higher viewer fan-out.
10. Review provider terms, data handling, consent, retention, security, regional support, reliability, and spend caps.

## 7. Decision gate

Do not start provider integration until all of these are answered:
- Which provider exposes both Male and Female prebuilt voices through its actual streaming translation endpoint?
- Can its output be consumed incrementally with latency suitable for live video?
- Can one session's output be redistributed to multiple LiveKit viewers under contract?
- Does the language set meet the initial MEEi launch requirement?
- What is the measured total cost for a popular live room?
- Can MEEi enforce a hard spend cap and automatically stop unused translation sessions?

No app code, Supabase schema, Edge Function, secret, billing, deployment, or production change is included in this document.
