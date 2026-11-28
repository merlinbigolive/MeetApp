# MEEi Profile Media and Save Review

**Review date:** 2026-11-28  
**Reviewed branch:** `test/profile-load-save`  
**Reviewed commit:** `b97e5791e4094934c657ccb41c056b95d28cee5f`  
**Status:** Read-only code review; findings are not implementation claims.

## Scope

Reviewed the profile save and profile-media selection/upload paths in `App.tsx`, alongside the approved UX/performance requirements in `docs/MEEI_CHAT_AND_UX_PERFORMANCE_REQUIREMENTS.md`.

No application code, database schema, live Supabase data, or production configuration was changed during this review.

## What is already present

- Profile save uses a synchronous ref lock to prevent duplicate saves.
- Save verifies the current authenticated user and requires the profile to be fully loaded for that same user before writing.
- Save reports success only after the profile update returns a row; failures leave the edit flow available for correction/retry.
- Media gallery changes use per-gallery locks to prevent overlapping add/replace operations.
- Media upload verifies the signed-in account against the loaded profile owner.
- Media replacement uses compare-and-swap matching on the previously observed storage path; empty slots use insert-only behavior.
- Failed uploads attempt to remove the newly uploaded storage object, reducing orphaned files.
- Previous media cleanup is attempted after the replacement metadata is saved.

## Findings to address

### P1 — Media is buffered fully in memory

The current upload path fetches the selected local URI, converts the response to an `ArrayBuffer`, and uploads that complete buffer. The UI accepts files up to 50 MB.

**Risk:** Large photos/videos can create significant memory pressure on lower-end Android devices, potentially causing slowdowns, app termination, or a poor experience while the upload is prepared.

**Recommended next step:** Profile memory use on representative low-memory Android devices. Evaluate a streaming or file-backed upload approach supported by the chosen Expo/Supabase versions. Keep the current 50 MB limit until measured evidence supports changing it.

### P1 — No true byte-based upload progress is exposed

The current upload call awaits completion but does not expose transfer progress to the UI.

**Risk:** Users cannot distinguish a slow upload from a stalled upload, and the app cannot communicate meaningful progress for large media.

**Recommended next step:** Select an upload API that exposes real transfer progress in the current React Native/Expo environment. Add progress only when it reflects actual transferred bytes; do not simulate percentages. Preserve retry, cancellation, duplicate prevention, and cleanup behavior.

### P2 — No explicit pre-upload preview step

The selected media is uploaded after picker selection; the current path does not provide a separate confirmation/preview step before transfer.

**Risk:** Users may upload the wrong photo/video or consume data before confirming their selection.

**Recommended next step:** Add a lightweight preview/confirm/cancel stage before upload. Ensure cancellation performs no storage write and releases the gallery lock.

### P2 — Device and network lifecycle coverage remains required

The reviewed path does not itself demonstrate tested behavior for app backgrounding, process termination, network interruption, retry after interruption, or large-video performance.

**Recommended next step:** Add focused tests and manual device scenarios for slow/interrupted networks, background/foreground transitions, retry, cancellation, and repeated gallery actions. Verify no duplicate metadata rows or orphaned storage objects remain.

## Validation still required

- Measure memory and responsiveness for media sizes across the accepted range on low-, mid-, and high-end Android devices.
- Verify actual upload progress against bytes transferred.
- Verify preview cancellation, upload cancellation, retry, and network recovery.
- Verify profile save behavior during network failure, repeated taps, and account switching.
- Verify media replacement/removal consistency across two devices.
- Keep all database integration testing in an isolated disposable/staging database.

## Safety boundary

This review is documentation only. The PR remains Draft. Do not merge it or apply any SQL migration to the live Supabase project without the owner's explicit approval. No paid service or new infrastructure is authorized by this review.
