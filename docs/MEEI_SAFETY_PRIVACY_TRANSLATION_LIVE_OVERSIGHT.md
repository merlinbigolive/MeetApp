# MEEi Safety, Privacy, Translation & Owner Live Oversight Requirements

Status: owner-requested product requirements, approved for architecture/planning. This document does not claim the features are implemented. No production settings, database migrations, recording, or live-stream access are activated by this document.

## 1. Capture protection for Live, calls, and profile photos

### User-facing requirement
- Discourage and block operating-system screenshots and screen recordings of MEEi Live streams, one-to-one/group video calls, voice-call screens, and profile-photo viewing wherever the platform exposes a supported prevention API.
- Apply protection to both sides of calls and all participants' protected call/live surfaces.
- Do not permit app-provided screen sharing or in-app recording of protected calls/live sessions unless a separately approved, consent-based product flow is introduced.
- When a device/platform reports active screen capture but cannot prevent it, show a clear warning to participants and apply the strongest available mitigation (for example, hide sensitive content/blur protected surfaces or terminate the protected view according to approved policy).
- Profile photo viewer must use the same platform capture-protection strategy; avoid exposing full-resolution image URLs unnecessarily.

### Platform limitation — must be communicated honestly
No mobile app can guarantee that nobody can ever copy what is displayed. Android FLAG_SECURE can block normal screenshots and non-secure display capture for protected windows on supported devices, but cannot stop an external camera, a modified/rooted OS, every OEM/system recorder, or capture outside the protected window. iOS provides capture-state detection and mitigation but does not offer a universal guarantee that all screenshots/recordings can be prevented in every context. Voice audio can also be captured externally. The UI and privacy policy must never promise absolute prevention.

### Implementation controls
- Android: apply FLAG_SECURE to every sensitive Activity/window and verify modal, navigation, picture-in-picture, LiveKit call, profile-photo viewer, and app-switcher snapshots. Do not rely only on a React component overlay.
- iOS: use supported capture-state notifications/detection, promptly obscure protected content during active recording/mirroring, and handle app-switcher snapshots. Document that screenshot prevention itself is not universally guaranteed.
- Add device/OS compatibility tests and an explicit fallback state when capture detection APIs are unavailable.
- Do not log image contents, call media, or sensitive screen contents.

## 2. Delete-for-everyone transparency

- When a sender deletes a message for everyone, replace it in both participants' timelines with a neutral “This message was deleted by the sender” event.
- Notify the other participant in the conversation in real time and preserve ordering/timestamp. Do not silently remove the message with no indication.
- Keep the event idempotent and synchronized across devices/offline reconnects; prevent sender-side UI from claiming success until the server confirms.
- Define and enforce a deletion window only if the owner explicitly approves one. Otherwise do not invent a time limit.
- Separate user-visible deletion from legally required safety evidence retention. Any retained copy must be access-controlled, purpose-limited, disclosed in policy, and never visible as ordinary chat content.

## 3. Translate any message into the user's chosen language

- Add a message action on tap/long-press: “Translate”; translate the selected message into the recipient's chosen app language, with a language selector for any supported target language.
- Support automatic source-language detection and a broad multilingual catalog, including scripts and right-to-left languages. Do not claim literally every world language is supported; show provider-supported languages and graceful “language not supported” fallback.
- Keep original and translated text distinct; allow “Show original” and retry/change target language.
- Translation must not change the stored original message, sender identity, timestamps, or moderation decision.
- Protect privacy: translate through an approved server-side provider or vetted on-device model; disclose any third-party processing, minimize retention, redact unnecessary identifiers, and never expose provider credentials in the APK.
- Add rate limits, cost controls, caching keyed by message/version/target language, and deletion/invalidation when the underlying message is deleted.
- Treat translations as untrusted derived text; they must not bypass abuse moderation or safety reporting.

## 4. Automatic abusive-language and harassment prevention

- Run server-authoritative moderation before publishing user comments and messages, with client-side preflight feedback only as a convenience.
- Detect profanity, targeted abuse, slurs, threats, sexual harassment, and common obfuscations across supported languages, transliterations, mixed-language/Hinglish, Unicode lookalikes, spacing, and emoji substitutions.
- Use a layered approach: maintained language lexicons plus contextual classification; do not rely on a simple word blacklist alone.
- Define outcomes: block clearly abusive content, warn/ask user to edit borderline content, and allow benign reclaimed/contextual uses where policy permits. Provide a short explanation and appeal/report route.
- Prevent repeated attempts with rate limits and escalating account-level enforcement, with human review for severe sanctions.
- Keep moderation policy/version, reason category, model/lexicon version, and decision outcome in restricted audit records. Minimize stored message content and retention.
- Do not automatically permanently ban users solely from one model score. Measure false positives/negatives across languages and add reviewer quality checks.
- Ensure moderation covers message edits, replies, comments, Live chat, and any new user-generated text surfaces.

## 5. Owner Admin live monitoring and evidence capture

### Owner-only capability
- Add a privileged “Live Oversight” area in the main Owner Admin Panel. The owner can view a directory of currently active public Live sessions, open an authorized session for real-time viewing, and inspect its live comments/chat and moderation/report context.
- This is an oversight tool, not a covert backdoor. It must not silently join as a normal viewer, impersonate a user, or expose private one-to-one calls by default.
- Private video/voice calls are excluded from routine owner viewing/recording. Any exceptional access must require a separately approved, lawful, narrowly scoped incident workflow and must not be silently enabled.

### Evidence recording controls
- Permit owner-authorized recording of a public Live stream only for a documented safety/security incident or other lawful evidence purpose, for a selected duration of 10, 15, or 30 minutes.
- Do not show a per-session recording indicator, REC badge, popup, push notification, sound, or other in-Live recording alert to the broadcaster or viewers. Keep the Owner Admin's identity and operational monitoring activity private.
- Disclose in MEEi's privacy policy/terms, before users use the service, that public Live sessions may be monitored and recorded by authorized safety personnel for specified safety/security and lawful evidence purposes. Do not imply that policy disclosure overrides consent or notice requirements imposed by applicable law.
- Before enabling recording in any region or scenario, obtain legal review of the applicable notice/consent rules. If the law requires a per-session notice, participant consent, or another safeguard that conflicts with the no-in-Live-notification product requirement, disable recording for that region/scenario unless a compliant flow is separately approved by the owner. Do not silently bypass legal requirements.
- Require a reason/category, incident or report reference where available, confirmation, and an append-only audit entry for start/stop/export/delete/access.
- Stop automatically at the selected duration; provide immediate stop; enforce storage quotas and retention expiry; encrypt evidence at rest and in transit; tightly restrict access; watermark exports with case ID/time/authorized operator; log every playback/download.
- **15-day validity + 15-day Trash:** the 15-day validity period starts when recording is completed/stopped. Keep the evidence in encrypted, access-restricted active storage for 15 days. At expiry, automatically move it to a restricted Trash area for 15 more days. At the end of the Trash period, permanently delete the recording and its media copies automatically. The Admin Panel must show both expiry dates, and the system must audit each automatic move and deletion result. No manual action should be needed.
- The audit log may retain only minimal non-media metadata (such as case ID, timestamps, actor, and deletion outcome) under a separately approved retention policy; it must not keep a hidden copy of deleted media. A legally mandatory preservation hold, if any, must be narrowly scoped, documented, access-restricted, and reviewed by counsel; otherwise the 15+15-day schedule applies.
- Recording pipeline must be server-side and authorized by the Live media provider; never depend on secretly recording the owner's phone screen. Verify provider capability, participant disclosure, regional law, and infrastructure cost before implementation.
- Admin must see stream status and comments without acquiring permission to read unrelated private messages or call media.
- Any access failure, stream end, or recording pipeline failure must be explicit; never claim evidence was captured unless the backend confirms a complete, integrity-checked file.

## 6. Authorization and audit safeguards

- Live oversight and evidence permissions are separate high-risk permissions, granted only to the owner by default; delegated moderators may receive limited comment/report access but not recording/export.
- Enforce authorization in server-side functions and provider credentials, not by hiding UI buttons.
- Require fresh owner authentication/MFA for recording start, export, and sensitive evidence access where supported.
- Audit actor, target Live session, reason, selected duration, start/stop timestamps, file integrity hash, access/export events, and outcome. Avoid putting private message contents or credentials in logs.
- Add abuse alerts and a review process for owner/staff access. Keep a documented emergency revocation path.
- The owner must approve applicable recording policy, consent language, retention duration, supported regions, and provider costs before enabling this feature in production.

## 7. Delivery and test plan

1. Inventory existing chat, message deletion, translation, moderation, profile-photo, LiveKit, Live chat, call, admin RBAC, and storage implementations.
2. Confirm Android/iOS capture-protection limits and implement a reusable protected-window layer with device tests.
3. Add server-authoritative delete-for-everyone event semantics and realtime/offline synchronization tests.
4. Add translation provider abstraction, language capability registry, privacy disclosure, rate/cost limits, and per-message UI.
5. Add multilingual moderation pipeline and adversarial/false-positive test corpus before enforcement rollout.
6. Build Owner Live Oversight read-only viewing first; independently security-review owner authorization.
7. Add evidence recording only after provider capability, consent/legal review, storage encryption, the 15-day active + 15-day Trash auto-deletion lifecycle, access audit, and incident workflow are approved.
8. Roll out gradually with monitoring, rollback, and clear user-facing privacy explanations.

## 8. Definition of done

Capture protection is applied consistently with documented platform limitations; delete-for-everyone is visible to both sides; message translation supports the provider's declared language catalog without changing originals; abusive content is blocked server-side with appeal and false-positive safeguards; and owner Live oversight is owner-only, transparent, audited, time-limited, securely stored, and legally reviewed. No feature is considered done merely because a UI control exists.
