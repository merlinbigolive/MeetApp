# MEEi Resumable Profile Media Upload — Implementation Plan

## Status

Planning branch only. No resumable-upload code or dependency has been added yet.

- Parent implementation: `feature/profile-media-preview` at `5a5a94c`
- Existing preview PR #9 remains Draft and unmerged.
- Existing profile upload path remains unchanged.
- No production Supabase schema, policy, bucket, or migration changes are proposed in this plan.

## Goal

Replace the current whole-file in-memory profile media upload with a resumable TUS transport only after a tested pilot proves that it works reliably in Expo SDK 54 / React Native Android and iOS.

The current upload reads the selected local URI with `fetch(uri)`, materializes the complete file as an `ArrayBuffer`, then calls Supabase Storage `upload()`. The current picker enforces a 50 MiB limit. This can create unnecessary memory pressure and does not provide true byte-based progress or robust resume after interruption.

## Preserve existing product and security behavior

The pilot must preserve all of the following:

- Existing preview-before-upload and explicit confirmation.
- Existing 50 MiB media limit unless separately approved.
- Existing authenticated-user check and `isProfileSessionOwner` / `profileLoadStatus === 'ready'` guard.
- Existing gallery lock and re-check of the target slot after confirmation/resume.
- Existing compare-and-swap update of the exact previously observed `profile_media` row, and insert-only behavior for an empty slot.
- Metadata is committed only after the media object has uploaded successfully.
- Previous media is removed only after metadata replacement succeeds.
- Failed/incomplete uploads must not be published in the profile gallery.
- No duplicate gallery rows or duplicate upload completion on retry, app restart, account switch, or concurrent device activity.
- No access token, refresh token, service-role key, or other Supabase credential is persisted in upload-resume storage.
- Storage RLS/policies remain the server-side authorization boundary.

## Proposed pilot architecture

1. Keep the selected media in the preview flow. On confirmation, copy it into app-controlled persistent document storage before starting a long upload, so a cache URI disappearing after app restart does not invalidate resume. Verify the exact Expo SDK 54 FileSystem API and Android/iOS behavior before adding a dependency or writing this step.
2. Use `tus-js-client` against the Supabase Storage TUS endpoint. React Native file-URI support and `onProgress(bytesSent, bytesTotal)` are prerequisites to verify in the pilot.
3. Implement a custom TUS URL storage adapter. React Native does not provide browser Web Storage; do not assume tus-js-client's default browser URL persistence works. Store only the minimum resume record: account user ID, upload fingerprint/record ID, resumable upload URL, local persistent file URI, storage object path, content type, byte size, creation/expiry metadata, and gallery target intent.
4. Treat the resumable upload URL as sensitive session data. Select and validate an appropriate protected persistence mechanism before implementation. Scope every record to the authenticated account. Never reuse a record after account switch or sign-out. Do not store auth tokens; obtain a fresh access token before each upload/resume attempt.
5. Report real byte progress from TUS callbacks. Model states explicitly: preparing, uploading, paused/interrupted, resuming, finalizing, success, failed, and cancelled. Do not invent progress values.
6. After TUS reports completion, re-check the current session owner and gallery slot, then run the existing metadata compare-and-swap / insert-only operation. Do not write gallery metadata before upload completion.
7. On successful metadata commit, clear the resume record and local temporary file. On retryable network/app interruption, preserve the resume record and local file. Define and test explicit user-cancel behavior before shipping; cancellation must not silently publish media.
8. If the TUS session is expired or the local file is unavailable, show a recoverable message and offer a fresh upload. Do not create duplicate gallery entries.

## Required investigation before implementation

- Verify Supabase Storage TUS endpoint, required headers, token refresh behavior, upload metadata, chunk-size guidance, and server-side session expiry/termination behavior against current official documentation.
- Verify the installed `tus-js-client` version's React Native file-URI support, custom URL storage contract, progress callbacks, retry behavior, and any React Native-specific dependencies.
- Verify Expo SDK 54 persistent file-copy APIs on both Android and iOS. `expo-file-system` is not currently a direct dependency in `package.json`; do not assume a transitive install is sufficient.
- Choose secure persistence for resumable upload URLs. AsyncStorage is already installed, but is unencrypted and must not be selected for sensitive resumable session URLs without a documented security decision.
- Confirm whether Supabase Storage TUS supports session termination and how abandoned sessions are cleaned up. Do not assume the termination extension is enabled.
- Confirm whether an app process restart can reopen the persisted local file URI on both platforms.

## Test matrix

- Small image and video upload; exact byte progress reaches total only on actual completion.
- Maximum allowed 50 MiB file; memory usage does not scale by loading a second full ArrayBuffer.
- Slow network, offline transition, timeout, and reconnect.
- App background/foreground and forced app process termination/reopen.
- Resume on the same account; reject resume after sign-out or account switch.
- Expired upload URL and missing local temporary file.
- Two devices editing the same gallery slot; compare-and-swap must prevent stale overwrite.
- Two simultaneous upload attempts to the same gallery; gallery lock/idempotency prevents duplicate rows.
- Upload completes but metadata commit fails; object is not published and cleanup/retry is safe.
- Metadata commits but gallery refresh fails; report saved state accurately and avoid duplicate upload.
- Cancel before upload, cancel mid-upload, and retry after cancellation.
- Android and iOS Expo SDK 54 builds and runtime tests.

## Rollout gates

- Prototype in this isolated branch only.
- Keep the existing Supabase `upload()` path available until the TUS pilot passes the complete test matrix.
- Keep the PR Draft until CI and physical-device testing pass.
- Do not merge to `main`, change live Supabase policies/schema, or apply migrations without explicit approval.
- No paid Supabase branch/project or new paid service without explicit approval.

## Acceptance criteria

TUS is not ready to replace the current upload until actual byte progress, interrupted-upload resume after app restart, account isolation, persistent local-file availability, gallery compare-and-swap safety, cleanup, and Android/iOS builds are all verified with evidence.


## Verified protocol findings (28 November 2026)

- Supabase currently recommends TUS for files larger than 6 MB, unstable networks, or byte-progress reporting. Its documented chunk size is 6 MiB and should not be changed unless Supabase updates its guidance.
- Use the direct Storage hostname form `https://<project-ref>.storage.supabase.co/storage/v1/upload/resumable`, not the generic project API hostname, for the TUS endpoint.
- Supabase documents that each upload gets a unique upload URL valid for up to 24 hours. An expired session must be restarted; the local file must still be available.
- Supabase documents conflict protection: concurrent clients sharing one upload URL cannot both write; separate upload URLs targeting the same object path can conflict, while `x-upsert` changes the winner semantics. The pilot should keep unique object paths and must not enable upsert, preserving the app's metadata compare-and-swap design.
- `tus-js-client` supports React Native file URI objects, but React Native has no browser Web Storage. Its built-in URL persistence/fingerprint resume options are therefore unavailable; a custom `urlStorage` adapter is required. The documented adapter contract includes `findAllUploads`, `findUploadsByFingerprint`, `removeUpload`, and `addUpload`.
- `tus-js-client` exposes actual byte progress through `onProgress(bytesSent, bytesTotal)`.
- Expo SecureStore provides encrypted key-value storage backed by Android Keystore / iOS Keychain, but the documentation warns that large values may fail on some iOS versions (historically around 2 KB). Therefore, do not assume a full TUS URL/record always fits in one SecureStore value. The implementation must validate URL size and choose a secure, tested record layout or a different protected storage design.
- Expo FileSystem's modern `File` / `Directory` API supports copying/moving files. The current online Expo documentation redirected the SDK 54 URL to the latest SDK docs during this review, so implementation must still confirm the exact installed SDK 54 package/API versions from Expo's SDK 54 compatibility data before coding.

Sources reviewed: Supabase Storage resumable upload docs; tus-js-client React Native and URL storage API docs; Expo FileSystem and SecureStore docs. See the implementation PR description for source links and test evidence when code is added.
