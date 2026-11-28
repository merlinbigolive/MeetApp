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
- Supabase's hosted Storage guide currently documents upload URLs as valid for up to 24 hours. However, Storage's published server configuration exposes a configurable TUS URL expiry (with a 1-hour default in the documented self-hosted configuration). Therefore, treat 24 hours as a documented upper bound, not a guaranteed project-specific lifetime. The client must handle server-reported expired sessions and restart safely; never rely on a hard-coded client TTL alone.
- Supabase documents conflict protection: concurrent clients sharing one upload URL cannot both write; separate upload URLs targeting the same object path can conflict, while `x-upsert` changes the winner semantics. The pilot should keep unique object paths and must not enable upsert, preserving the app's metadata compare-and-swap design.
- `tus-js-client` supports React Native file URI objects, but React Native has no browser Web Storage. Its built-in URL persistence/fingerprint resume options are therefore unavailable; a custom `urlStorage` adapter is required. The documented adapter contract includes `findAllUploads`, `findUploadsByFingerprint`, `removeUpload`, and `addUpload`.
- `tus-js-client` exposes actual byte progress through `onProgress(bytesSent, bytesTotal)`.
- Expo SecureStore provides encrypted key-value storage backed by Android Keystore / iOS Keychain, but the documentation warns that large values may fail on some iOS versions (historically around 2 KB). Therefore, do not assume a full TUS URL/record always fits in one SecureStore value. The implementation must validate URL size and choose a secure, tested record layout or a different protected storage design.
- Expo FileSystem's modern `File` / `Directory` API supports copying/moving files. The current online Expo documentation redirected the SDK 54 URL to the latest SDK docs during this review, so implementation must still confirm the exact installed SDK 54 package/API versions from Expo's SDK 54 compatibility data before coding.

Sources reviewed: Supabase Storage resumable upload docs; tus-js-client React Native and URL storage API docs; Expo FileSystem and SecureStore docs. See the implementation PR description for source links and test evidence when code is added.


## SDK 54 compatibility decision (verified against the SDK 54 release branch)

The Expo SDK 54 `bundledNativeModules.json` declares:

- `expo-file-system: ~19.0.24`
- `expo-secure-store: ~15.0.8`

These are the compatible ranges to use if/when the pilot adds the modules. Do not install latest SDK 58/57 package versions into this SDK 54 app. The SDK 54 release notes confirm that the modern object-based FileSystem API is stable in SDK 54; use the SDK 54 package's `File`, `Directory`, and `Paths` API rather than deprecated legacy methods.

### Resume-record storage decision for the prototype

- Copy selected media into the app's persistent `Paths.document` area before starting the network transfer. Use a unique generated local filename; do not use the user's original filename as a path.
- Keep non-secret metadata (account ID, upload record ID, object path, local file URI, MIME type, byte size, timestamps, and gallery slot intent) in a small versioned AsyncStorage record. This metadata alone must never authorize upload/resume.
- Store the TUS upload URL separately in Expo SecureStore under a per-upload key, with device-protected storage defaults. Never place it in AsyncStorage, logs, analytics, crash reports, or user-visible errors.
- Because SecureStore can reject large values on some iOS versions (historically around 2 KB), enforce a conservative URL-length limit before saving. If a URL cannot be securely persisted, do not silently fall back to plaintext storage; report that cross-restart resume is unavailable for that attempt and use the safe fresh-upload path.
- On resume, require the current Supabase session, compare its authenticated user ID to the record's owner, verify the local file still exists and its size matches, check record age against the upload-session expiry policy, and only then create a TUS client with a fresh access token. Never persist access/refresh tokens.
- On sign-out/account switch, do not allow records belonging to another user to be enumerated for resume. Clean up that account's local pending records only according to an explicit retention policy; do not delete another account's pending uploads.
- On successful metadata commit or explicit discard, remove the SecureStore URL, AsyncStorage record, and app-private temporary media file. On retryable failure, preserve them until expiry or user discard.

This is a conservative prototype decision, not yet proven on physical iOS/Android devices. Add instrumentation-free tests for oversized SecureStore URL handling, owner mismatch, expired records, missing local file, and cleanup idempotency before wiring it into the app.

## React Native file-reader investigation update (28 November 2026)

A source-level review of the pinned stable tus-js-client v4.3.1 implementation found an important limitation that changes the pilot design:

- The stock React Native reader detects an input object with a uri property and calls uriToBlob(uri) before constructing its FileSource. This materializes the selected file as one Blob before chunked TUS requests begin. Therefore, passing the picker asset directly to new tus.Upload(asset, ...) does not meet MEEi's memory-efficiency requirement, even though the network protocol itself is chunked.
- Do not ship the stock React Native URI reader for MEEi's 50 MiB profile media limit.
- Expo SDK 54's expo-file-system ~19.0.24 exposes FileHandle random-access reads: set offset, then read a bounded number of bytes. The SDK 54 FileSystem documentation also describes File as implementing Blob, but relying on Blob.slice() alone is not enough to prove that native upload requests avoid buffering the entire file.
- Preferred prototype direction: supply a custom fileReader to tus.Upload. It should open the app-private persistent file with Expo File.open(FileMode.ReadOnly), report the exact file size, seek to each requested start offset, read no more than the configured chunk length, return that bounded Uint8Array as the slice body, and close the handle when the source is closed. The upload input may remain an object with uri; the custom reader must handle it directly and must not call the stock uriToBlob helper.
- This is a design hypothesis, not yet a proven implementation. Before wiring it into the profile flow, add isolated tests for exact offset/range behavior, short final chunks, retrying the same range, missing/truncated files, and handle cleanup. Then verify on physical Android and iOS that the React Native HTTP stack accepts the bounded typed-array body and that peak memory remains bounded by a small number of chunks rather than total file size.
- Keep Supabase's documented 6 MiB chunk recommendation as the initial pilot target, subject to native-device validation. Do not silently fall back to whole-file Blob/ArrayBuffer reads if the custom reader or native request body is unsupported; retain the existing upload path only as an explicit safe fallback while the TUS pilot remains disabled.
- Pin stable tus-js-client@4.3.1 for the prototype investigation; do not use the v5 prerelease in this SDK 54 pilot. The package's own React Native demo confirms URI-based inputs, but the source inspection above shows why the demo alone is insufficient evidence for MEEi's memory requirements.

The pilot acceptance gate is therefore stricter than basic TUS success: each request body must be a bounded chunk read from disk, not a full-file Blob created before transfer. Physical-device memory and retry tests are mandatory.

## TUS v4.3.1 custom-reader contract correction (28 November 2026)

A deeper inspection of the exact v4.3.1 source and type declarations found a compatibility detail that must be handled in the prototype:

- The custom `fileReader` contract is `openFile(input, chunkSize) -> FileSource`; the returned source provides `size`, `slice(start, end) -> { value, done }`, and `close()`.
- The v4.3.1 upload implementation determines each returned chunk's byte length using `value.size`. A raw `Uint8Array` exposes `byteLength` / `length`, not `size`, so returning it directly is not compatible with the current upload-size accounting and can make the client treat the chunk as zero bytes.
- The prototype should therefore read at most the requested range into a bounded `Uint8Array`, then wrap only that chunk in a `Blob` (or another body type proven to expose the exact `size` property and be accepted by React Native XHR). Confirm `blob.size === bytesRead` before returning it. This still avoids materializing the complete 50 MiB file; the largest constructed Blob is bounded by the configured chunk size. Verify on actual Android that the Blob constructor and XHR request body do not duplicate/buffer the whole source file.
- Use `parallelUploads: 1` explicitly for the first pilot. Expo FileHandle maintains a mutable offset and documents that async operations on one handle are not guaranteed to execute in call order. To avoid offset races, each `slice(start, end)` should open its own read-only handle, set its offset to `start`, read only `end - start` bytes (or the remaining file length), and close that handle in a `finally` block. This also makes retrying the same range deterministic. The source-level `close()` should prevent any later slice calls; it must not leave an open descriptor behind.
- Snapshot and validate the file size when opening the source. Reject a missing, inaccessible, or truncated file; do not return a short non-final chunk as if it were complete. For a final short chunk, return the actual bounded Blob and set `done: true` only when the requested end reaches the captured file size and the expected remaining bytes were read. Return `value: null, done: true` only when no bytes remain.
- The tus v4.3.1 default HTTP stack sends the returned value through `XMLHttpRequest.send(body)` and its progress handler uses XHR upload progress. Blob is the conservative first body candidate because it matches the stock reader's existing request-body type; however, React Native native XHR behavior, upload progress, retry and memory characteristics still require physical-device validation.

This correction supersedes any earlier suggestion to return a raw `Uint8Array` directly. No application code or dependency was changed by this investigation. The prototype remains unimplemented and disabled until its isolated tests and device checks pass.
## Isolated disk-backed reader prototype (28 November 2026)

A dependency-free prototype has now been added on this branch:

- `profileMediaTusFileReader.js` implements the TUS `fileReader.openFile` / `FileSource` shape with an injected read-handle factory. This keeps Expo native file access injectable and avoids adding an Expo or TUS dependency before the adapter contract is tested.
- Each `slice(start, end)` opens a separate read-only handle, seeks to the requested offset, reads only the requested bounded range, wraps only those bytes in a Blob, validates the Blob byte size, and closes the handle in `finally`.
- The source snapshots file size and rejects invalid ranges, a changed file size, short/truncated reads, oversized chunk requests, and reads after source closure.
- `tests/profileMediaTusFileReader.test.cjs` adds six Node test cases covering exact range reads, final short chunk, retrying the same range, concurrent independent ranges, missing/changed/truncated files, and cleanup.
- The adapter is not wired into `profile.tsx`, Supabase Storage, or an actual `tus.Upload` instance. No package/dependency or live Supabase change was made. Native Expo FileHandle integration, React Native XHR Blob handling, upload progress, and memory behavior remain unverified.

Before integration, run the new tests in CI, add an Expo SDK 54 adapter using `File.open(FileMode.ReadOnly)`, and validate the actual native request body and memory profile on the Android device. Keep the pilot disabled until those gates pass.
## Expo SDK 54 native FileHandle adapter (28 November 2026)

- Added the direct dependency `expo-file-system@~19.0.24`, matching the Expo SDK 54 bundled version.
- Added `profileMediaExpoTusFileReader.ts`. It adapts SDK 54 `File.open()` / `FileHandle.readBytes(length)` to the isolated reader and closes native handles through the reader's per-slice cleanup.
- SDK 54 `FileHandle.readBytes` is synchronous and returns a bounded `Uint8Array`; the adapter wraps it in an async function to satisfy the generic reader interface. FileHandle `offset`, `size`, and `close()` are used directly.
- The adapter deliberately accepts only `file://` app-private persistent URIs. It rejects picker `content://` or cache inputs rather than silently uploading a non-persistent source. The copy-to-app-private step is not yet implemented.
- This adapter is still not wired into profile upload or `tus.Upload`. The generated dependency lockfile is CI-only in this repository. Native Android/iOS runtime and XHR Blob tests remain required.
### Native FileHandle implementation caveat

Review of the SDK 54 Android native source (`FileSystemFileHandle.kt`) shows that `File.open()` currently constructs `RandomAccessFile(file.javaFile, "rw")`, not an OS-level read-only descriptor. The adapter only calls `readBytes`, changes `offset`, and closes the handle; it never calls `writeBytes`, but the underlying descriptor is opened read/write. Do not describe this as a native read-only handle. Confirm iOS behavior and Android file permissions on device before rollout.

The native `readBytes(length)` implementation allocates up to the requested length and performs a single `FileChannel.read`. A physical-device test must confirm exact reads for normal files and detect files changed/truncated during upload; JS tests cannot prove native FileChannel read behavior.