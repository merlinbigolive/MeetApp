# MEEi Profile Media Preview — Implementation Plan

**Status:** Preview UI implemented in the working branch; automated validation pending.
**Base:** `4da374a9da4fbdfdaf039726e8697b783bc03b13`
**Working branch:** `feature/profile-media-preview`

## Goal

Let a user inspect a selected profile image or video before uploading it. The user must explicitly confirm the upload or cancel the selection. Preserve the existing account-ownership checks, gallery mutation locks, compare-and-swap behavior, and orphan cleanup.

## Current behavior confirmed in App.tsx

- `chooseMedia(kind, index)` opens the system media picker and continues directly into upload after a selection.
- Avatar selection is image-only and cropped to a square; cover and post galleries accept images or videos.
- The picker limits video duration to 60 seconds and checks a 50 MB size limit when the picker provides a file size.
- The selected local file is currently read fully into an ArrayBuffer before Supabase Storage upload.
- Gallery locks currently cover picker selection through save/cleanup, preventing overlapping gallery mutations.
- The upload path verifies the authenticated user matches the loaded profile owner, saves metadata with compare-and-swap for replacement, and attempts cleanup of an uncommitted uploaded object.
- A real byte-based upload progress callback is not currently exposed.

## Proposed safe implementation sequence

### Step 1 — Preview/confirm/cancel only

1. Introduce a typed pending-media selection containing the local URI, media type, file name, MIME type, known file size, target gallery kind, and optional replacement index.
2. After picker selection and existing size validation, retain the pending selection and show a dedicated preview modal. Do not read the file into memory or upload it at this stage.
3. For images, render the selected local URI with contain/cover behavior that does not distort the image.
4. For videos, use the installed Expo Video API with playback paused by default and visible playback controls.
5. Confirm continues through the existing upload/save pipeline. Re-check the authenticated session and profile owner at confirmation time; do not trust the earlier picker-time session check alone.
6. Cancel, Android back, and modal close discard the pending selection without changing saved media.
7. The picker operation releases its gallery lock when it opens the preview. Confirmation reacquires the lock and re-reads the current gallery before calculating the target slot; the existing compare-and-swap check still protects against a concurrent remote change.
8. Preserve the existing 50 MB check and re-check the actual byte length before upload.

### Implementation notes

- Added a local preview modal for selected images and videos, with explicit Confirm upload and Cancel actions.
- Video preview is paused by default and exposes native playback controls.
- Confirm passes the selected asset into the existing upload handler; session ownership is re-checked before reading/uploading bytes.
- The preview stage itself does not read the selected file into memory or call Supabase Storage.

### Step 2 — Tests and regression checks

- Tapping the media icon opens the native system picker; Android does not request broad gallery permission, while iOS requests Photos access before video-capable cover/post selection.
- Selecting an image shows its preview and performs no upload until confirmation.
- Selecting a video shows a paused preview and performs no upload until confirmation.
- Cancel/back performs no Storage upload and no profile_media mutation.
- Confirm uploads once and refreshes the correct gallery.
- Duplicate taps cannot trigger concurrent uploads.
- A changed account/session before confirmation prevents upload.
- Replacing an existing item preserves compare-and-swap protection and does not delete the old object before metadata is saved.
- Picker cancellation, missing file size, missing MIME type, and upload failure leave the gallery consistent.
- Existing avatar crop behavior and gallery capacity rules remain unchanged.

### Step 3 — Separate upload transport improvements

Do not combine preview work with a transport rewrite. First verify the supported Supabase Storage/React Native upload APIs and whether they expose reliable byte-level progress in this Expo SDK. Then design memory-efficient large-media transfer, true progress, retry, cancellation, and interrupted-network recovery with dedicated tests. Never display simulated percentages.

## Safety boundaries

- No production Supabase schema/data/config changes.
- No merge to `main`.
- No replacement of the current upload transport in the preview-only step.
- Do not claim real upload progress until measured bytes are available from the actual transfer.
- Keep the PR Draft until automated checks and real Android device testing are complete.
