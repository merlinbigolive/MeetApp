# MEEi LIVE TRANSLATION — Product & Technical Specification

**Status:** Founder-approved product direction; design only  
**Scope:** Live creator audio translated into each viewer's chosen language  
**Implementation status:** Not implemented or activated by this document  
**Approval boundary:** No paid API usage, provider account setup, production secrets, production database changes, deployment, or spend is authorized.

## 1. Product promise

MEEi LIVE TRANSLATION helps viewers understand a live creator who is speaking another language. The creator speaks naturally in their own language; a viewer selects a target language and hears a live AI-translated voice track.

The experience should make global creator-viewer connection easier and help creators reach audiences beyond their own language.

## 2. Confirmed viewer experience

- The viewer can choose a supported target language.
- The viewer can choose one of two curated default AI voice styles: **Male** or **Female**.
- Both voices must sound natural and human-like, not robotic, metallic, or synthetic-sounding.
- The translated delivery should preserve the creator's speaking tone, conversational style, and detectable emotion as closely as technically practical (for example: cheerful, calm, sad, excited, playful, or firm).
- The viewer can switch back to the creator's original audio.
- **Do not display subtitles, captions, or translated text** as part of this feature.
- Do not clone or imitate the creator's personal voice. Use only the selected approved default male/female voice styles.

## 3. Audio quality requirements

Priority order:
1. Meaningful and accurate translation.
2. Natural, clear human-like speech.
3. Tone and emotion preservation where supported.
4. Low practical latency and stable playback.
5. Smooth synchronization with the live stream.

Do not promise zero delay or perfect emotion matching. Measure end-to-end latency, translation quality, voice naturalness, audio dropouts, reconnect behavior, and synchronization under real network conditions. If translation becomes unavailable or unreliable, provide a clear way to return to original audio without interrupting the video.

## 4. Live media architecture direction

Use a provider-agnostic server-side translation layer integrated with the existing live audio pipeline.

Recommended flow:
1. Creator publishes the original live audio/video as usual.
2. A trusted server-side media worker subscribes to the creator's audio.
3. The translation service processes continuous audio and produces translated speech for selected target languages.
4. The media layer distributes the appropriate translated audio track to viewers who selected that language and voice style.
5. Each viewer can switch between original audio and their selected translated audio without leaving the live room.

Avoid creating a separate translation session for every viewer when viewers can share the same target-language output. Reuse/fan out language tracks where the provider and media architecture permit, while keeping male/female voice selection supported. Do not assume the current LiveKit setup already supports this; inspect and validate the existing broadcast/viewer audio paths before implementation.

## 5. Language and voice selection

- Show only languages that the selected translation provider and production pipeline have actually validated.
- Do not advertise a fixed language count until tested and confirmed.
- Offer two curated options only: Default Male Voice and Default Female Voice.
- Preserve the viewer's chosen language and voice during the live session.
- The original audio must remain available.

## 6. Safety, privacy, and operational controls

- Process live audio only for the translation purpose and disclose this clearly to creators and viewers.
- Do not store raw audio or translated audio longer than operationally necessary; define retention and access controls before launch.
- Keep provider credentials and translation calls server-side; never expose secret API keys in the Android client.
- Apply authentication, authorization, rate limits, abuse controls, and provider error handling.
- Respect applicable privacy, consent, and data-protection requirements in each launch market.
- Do not use creator audio to train or clone voices.

## 7. Cost and rollout safeguards

- Track usage and cost by live room, target language, translated audio minutes, and provider.
- Add configurable spending limits, per-room limits, concurrency limits, alerts, and a global kill switch before enabling paid translation.
- Validate expected cost per translated viewer-minute and per live session before choosing a provider or default availability.
- Consider a limited opt-in beta and staged country/language rollout after quality, privacy, and cost testing.
- No paid provider, API spend, or production rollout is approved by this specification.

## 8. Acceptance checklist

- [ ] Viewer can select a supported target language.
- [ ] Viewer can select Default Male Voice or Default Female Voice.
- [ ] Both voices pass human listening checks for naturalness and intelligibility.
- [ ] Translated speech follows creator tone/emotion as closely as validated.
- [ ] No subtitles, captions, or translated text are shown.
- [ ] Viewer can switch to original audio at any time.
- [ ] Video remains available while audio mode changes.
- [ ] Latency, synchronization, reconnect, and fallback behavior are measured.
- [ ] Multiple viewers can share language output efficiently where technically supported.
- [ ] Privacy disclosure, consent, retention, access control, and abuse controls are reviewed.
- [ ] Per-room and global cost controls are tested before any paid launch.
- [ ] Android device testing and staged rollout approval are complete.

## 9. Explicitly out of scope unless separately approved

- Subtitle or caption translation.
- Creator voice cloning or voice imitation.
- Unreviewed claims about supported language count or guaranteed latency.
- Paid API activation, production secrets, deployment, or spending.
- Changes to the existing live system that could interrupt normal original-audio streaming.
