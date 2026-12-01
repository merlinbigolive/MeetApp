# MEEi Live Translation — Provider Evaluation (Pre-Implementation)

Date: 2026-12-01
Status: Research only. No provider selected, credentials configured, paid service activated, or production change made.

## Founder-approved product constraints

- Live speech-to-speech translation for viewers while the creator is speaking.
- No subtitles or captions in the viewer experience.
- Viewer chooses Original audio or Translated audio; never play both programmes simultaneously.
- Viewer selects target language and one of exactly two default voice styles: Male or Female.
- Voices must sound natural and human-like. Preserve creator emotion/prosody as closely as technically validated.
- Do not clone the creator's personal voice.
- Prefer one shared translated output per active language + voice combination, fan-out to multiple viewers, rather than a separate translation session per viewer.
- Keep the creator's original LiveKit audio/video path intact.
- No paid provider spend without founder approval.

## Provider findings from official documentation

### OpenAI Realtime Translation

- Dedicated streaming speech-to-speech translation endpoint; translated audio and transcript deltas arrive while source audio is still being received.
- Documented design uses one translation session per target output language.
- WebSocket input expects 24 kHz mono PCM16 and recommends 200 ms engine frames; translated output arrives as PCM16 audio deltas.
- Current model page lists $0.034 per minute of audio. This is a published list price, not a MEEi quote or approved budget.
- The translation-session configuration documents target language and input options; it does not document a selectable Male/Female output voice control. Therefore it is not yet a confirmed fit for MEEi's mandatory voice selector.
- Cookbook guide currently documents 13 target output languages and 70+ detected input languages; verify the live supported-language list before any implementation.

Official references:
- https://developers.openai.com/api/docs/guides/realtime-translation
- https://developers.openai.com/api/docs/models/gpt-realtime-translate
- https://developers.openai.com/api/reference/resources/realtime/translation-client-events
- https://developers.openai.com/cookbook/examples/voice_solutions/realtime_translation_guide

### Microsoft Azure Speech — Live Interpreter

- Official documentation describes low-latency speech-to-speech translation, automatic source-language detection, natural output voice, and preservation of speaker style/tone.
- Documentation says prebuilt voices and personal voice are supported; MEEi must use prebuilt/default voices only and must not clone the creator.
- Need a focused technical spike to prove the Live Interpreter API lets the application select the two required default Male/Female voices consistently across target languages, and to establish actual supported language pairs, regional availability, output streaming format, and LiveKit bridge method.
- Do not confuse Azure Live Interpreter with the separate Voice Live conversational-agent API; they are distinct products and feature sets.

Official references:
- https://learn.microsoft.com/en-us/azure/ai-services/speech-service/how-to-use-live-interpreter
- https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support

### Zoom Interpreter API

- Product documentation describes real-time speech-to-speech translation over secure WebSocket.
- Explicitly advertises male and female AI voices.
- Public product material currently lists 9 languages: English, Arabic, Chinese (Simplified), French, German, Italian, Japanese, Portuguese, and Spanish.
- This is the clearest documented match for the two voice-gender choices, but the limited language list may not meet MEEi's global ambition.
- API access/preview status, exact voice selection parameters, language direction coverage, pricing, latency, concurrency limits, retention, and audio output integration with LiveKit remain to be validated.

Official references:
- https://www.zoom.com/en/products/ai-services/interpreter-api/
- https://www.zoom.ai/products/ai-services/interpreter

## Preliminary comparison

| Requirement | OpenAI Realtime Translation | Azure Live Interpreter | Zoom Interpreter API |
|---|---|---|---|
| Streaming speech-to-speech | Documented | Documented | Advertised |
| Natural / emotion-aware output | Must test | Vendor says style/tone preserved | Natural voices advertised |
| Explicit Male/Female selector | Not documented for translation sessions | Not yet proven for this API path | Male/Female advertised |
| Global language breadth | 13 output languages documented in guide | Broad speech ecosystem; Live Interpreter pair coverage must be verified | 9 languages advertised |
| One shared output stream | Architecturally possible via one session per target language, then fan-out; bridge required | Must verify | Must verify |
| Public price evidence | $0.034/audio minute list price | Not assessed | Not assessed |
| MEEi fit today | Not confirmed due to voice selector gap | Promising candidate; technical proof required | Promising voice fit; language breadth concern |

## Preferred architecture independent of vendor

1. Preserve creator's original LiveKit microphone publication.
2. A trusted server-side media worker subscribes to the creator's source audio.
3. Maintain at most one translation session for each active (target language, voice style) pair, subject to provider support and capacity limits.
4. Publish each generated programme as a distinct translated audio track/stream.
5. Viewers subscribe to the original programme or one selected translated programme only.
6. Use listener counts and a short grace period to stop unused language/voice sessions safely.
7. Add queueing, timestamps, jitter buffering, reconnect handling, health metrics, and audio programme exclusivity.
8. Never expose provider secrets in the Android client.

Important: the cost-saving fan-out architecture is a design target, not yet proven for any listed provider. Confirm licensing/terms, stream redistribution rights, concurrency, and technical support before relying on it.

## Required proof-of-concept gates

- Confirm two selectable, stable default voice styles (Male/Female) for each language MEEi launches with.
- Human listening evaluation: naturalness, intelligibility, emotion/prosody, pronunciation, and translation faithfulness.
- Measure first translated audio latency, steady-state lag, drift, and reconnect recovery under realistic mobile networks.
- Verify provider audio can be bridged into LiveKit as a separate audio publication and fanned out to multiple viewers without per-viewer provider sessions.
- Test 1, 10, 100+ viewers on the same language/voice pair and record provider minutes, worker CPU/bandwidth, and total cost.
- Validate target language coverage, source auto-detection, code-switching, names, numbers, noisy environments, and overlapping speakers.
- Review data residency, audio retention/training terms, consent, abuse handling, service-region availability, rate limits, and outage behavior.
- Establish hard monthly spend caps and automatic session shutdown before any paid pilot.

## Decision

Do not select a provider yet. Azure Live Interpreter deserves a technical spike because its documentation explicitly discusses preserving speaker style/tone; Zoom deserves an API-access and voice-control check because it explicitly advertises Male/Female voices; OpenAI remains a candidate only if its translation output can meet the required two-voice choice through a supported and approved approach.

No code implementation, secrets, billing activation, deployment, or production database change is authorized by this research document.
