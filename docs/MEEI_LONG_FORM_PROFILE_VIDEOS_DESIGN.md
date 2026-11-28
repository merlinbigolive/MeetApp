# MEEi Long-form Profile Videos — Technical Design

**Status:** Design proposal only; no upload, schema, Storage, or production behavior is changed by this document.
**Branch:** `feature/shared-profile-view`
**Scope:** The profile's **VIDEOS** tab for landscape videos up to 15 minutes.

## Founder-approved product behavior

- Keep the existing profile identity/header and the existing **POSTS | VIDEOS** horizontal tab row unchanged.
- **POSTS** remains the default tab and continues to show Posts and Reels.
- **VIDEOS** shows only the account's long-form landscape videos.
- Render the videos as a vertical, one-video-per-row list (YouTube-style), never a grid.
- Use landscape 16:9 thumbnails; tapping a row opens playback.
- Maximum duration is 15 minutes (900 seconds).
- Keep private-profile and account-blocking rules in force.
- Do not change the existing profile gallery picker/upload constraints (60 seconds / 50 MB). Long-form video is a separate product and upload path.

## Repository findings

The current repository already has a general-purpose `public.posts` model:

- `posts.post_type` supports `text`, `photo`, and `video`.
- `posts.content_category` supports categories such as `videos`, `reels`, `funny`, `vlogs`, and `cinema`.
- Existing public video discovery reads from `posts` and its public search RPC.
- Existing media Storage setup creates a private `usay-media` bucket with a 50 MB object limit and MIME allow-list.
- The profile gallery picker is intentionally limited to 60-second videos and 50 MB.
- The current profile VIDEOS tab is a UI placeholder. No dedicated 15-minute profile-video record, metadata validation, upload pipeline, processing lifecycle, or profile playback query was found in the inspected files.

**Conclusion:** Do not place 15-minute uploads into the profile gallery or silently reinterpret existing Posts/Reels rows as the new long-form feature.

## Proposed isolated data model

Introduce a dedicated `public.long_form_videos` table rather than extending the profile gallery or overloading the existing Posts/Reels model.

Suggested fields (final names/types to be confirmed when implementation begins):

| Field | Purpose |
| --- | --- |
| `id` | UUID primary key |
| `user_id` | Owner; references the profile |
| `title`, `description` | Creator-supplied display metadata |
| `visibility` | `public`, `followers`, or `private` |
| `status` | `uploading`, `processing`, `ready`, or `failed` |
| `original_storage_path` | Private source object path |
| `playback_storage_path` | Processed playback object path |
| `thumbnail_storage_path` | Generated landscape poster path |
| `duration_ms` | Server-probed duration; must be greater than zero and no more than 900,000 |
| `width`, `height` | Server-probed dimensions; must confirm landscape orientation |
| `created_at`, `updated_at` | Lifecycle timestamps |

Database constraints should reject invalid states and impossible metadata, but database checks are not a substitute for inspecting the uploaded media bytes. The client must never be authoritative for duration, dimensions, codec, owner, or readiness.

## Upload and processing lifecycle

1. **Request upload:** An authenticated creator requests an upload intent. The server checks the active account, ownership, rate/abuse limits, and allowed upload size/type before issuing a narrowly scoped upload target.
2. **Upload to quarantine:** Upload the original to a dedicated private long-video bucket/path, separate from `usay-media`. Do not publish a row as playable at this stage.
3. **Verify bytes server-side:** A trusted processing worker probes the actual file, checks the container/codec, duration (maximum 900 seconds), dimensions (landscape), and file integrity. Reject client metadata that does not match the file.
4. **Process:** Generate playback-compatible renditions and a 16:9 thumbnail/poster. Processing must be asynchronous for large files; do not hold a mobile request open while transcoding.
5. **Finalize:** Only after processing succeeds, atomically mark the row `ready` and attach the processed paths and verified metadata. Failed or abandoned uploads remain non-public and are cleaned up.
6. **Play:** The app queries only `ready` rows visible to the viewer and requests a short-lived playback URL after authorization. Never expose the bucket publicly or store long-lived signed URLs in profile data.
7. **Delete:** Owner deletion first makes the row unavailable, then removes original, renditions, and thumbnail. A retryable cleanup task handles partial failures/orphaned objects.

The processing provider/worker is intentionally not selected here. Compare available infrastructure, cost, privacy, supported codecs, and operational burden before enabling any paid service. No paid service is authorized by this proposal.

## Access-control requirements

- Enable RLS on the new table.
- Owners may create and manage only their own records; update policies must enforce both `USING` and `WITH CHECK` ownership.
- Viewers may read only `ready` rows and only when the video visibility and profile privacy/follow relationship permit it.
- Private profiles must not expose videos to non-followers, even if an individual row is mistakenly marked public.
- Apply the app's account-blocking rules to list queries and playback URL issuance.
- Do not trust `user_metadata` or client-supplied owner IDs for authorization.
- Keep Storage private. Storage read/download authorization must independently enforce the same viewer rules; table RLS alone does not protect a leaked object path.
- Any privileged Edge Function/worker must authenticate the caller, validate ownership, minimize service-role scope, and never return service-role credentials.
- Rate-limit upload-intent creation, processing retries, and playback URL issuance. Add moderation/reporting and takedown handling before public launch.

## Profile VIDEOS tab presentation

- Query only the selected profile's `ready` long-form video rows, newest first.
- Use one full-width row per video, with a 16:9 landscape poster, title, creator/date metadata, and duration label.
- No two-column or masonry grid.
- Tapping a row opens a dedicated player screen/modal; stop playback when leaving the player or switching profile/tab.
- The owner may see processing/failed upload state and retry/delete controls; visitors see only ready content.
- Empty state should be neutral and must not imply that upload/playback is already available.
- Keep the current Posts/Reels tab content and gallery upload flow unchanged.

## Required validation before release

### Data and security tests
- Reject duration `0`, duration above 900,000 ms, portrait/square media, missing paths, and invalid lifecycle transitions.
- Reject forged owner IDs and cross-account updates/deletes.
- Confirm a private profile's videos are invisible to non-followers at both database and Storage/playback layers.
- Confirm blocked accounts cannot list or play each other's videos.
- Confirm non-ready and failed records never produce playback URLs.
- Confirm expired/revoked upload intents cannot be reused and orphan cleanup is retry-safe.

### Media and client tests
- Accept a valid landscape video of exactly 900 seconds; reject one longer than 900 seconds based on server-probed metadata.
- Verify actual byte size, MIME/container, codec, dimensions, duration, processing result, and generated thumbnail.
- Test interrupted upload, retry, duplicate finalize requests, processing timeout, and delete during/after processing.
- Verify the profile list is one row per video and 16:9, never a grid.
- Verify playback pauses when the player closes, the user changes profile, or the tab changes.
- Regression-test the existing gallery's 60-second / 50 MB limits and Posts/Reels behavior.

## Explicit non-goals for this design commit

- No SQL migration is created or applied.
- No Supabase Storage bucket or policy is changed.
- No Edge Function, transcoding vendor, paid plan, or external service is enabled.
- No existing Posts/Reels or gallery records are migrated.
- No change is made to the current profile VIDEOS placeholder until the dedicated pipeline is implemented and tested.


## Implementation progress (repository only)

The following first-stage artifacts are now present on the feature branch:

- `supabase_long_form_profile_videos_setup.sql`: dedicated table, private Storage bucket, owner/visibility/block-aware read policy, and upload-intent rate limit.
- `supabase/functions/long-form-video-upload-intent/index.ts`: authenticated server-side upload-intent endpoint that creates a private signed upload token and does not accept client duration/dimensions as verified metadata.
- `tests/longFormVideoContract.test.cjs`: static contract checks for isolation, access policy, limits, and the upload feature gate.

The approved upload caps are **720p: 100 MiB (104,857,600 bytes)** and **1080p: 200 MiB (209,715,200 bytes)**, with a maximum duration of 15 minutes for both. The private bucket and upload-intent endpoint use the 200 MiB overall ceiling (`file_size_limit=209715200` and `MEEI_LONG_VIDEO_MAX_BYTES=209715200`). A trusted worker must inspect the actual uploaded bytes and verified dimensions, then enforce the tier-specific cap: up to 720 pixels high is limited to 100 MiB; above 720 and up to 1080 pixels high is limited to 200 MiB. Reject files above 1080p unless a separately approved down-conversion policy is implemented. The worker must also verify the 900-second duration limit. Client-declared resolution and file size are untrusted hints, not authorization to bypass these checks. `MEEI_LONG_VIDEO_UPLOADS_ENABLED` remains false by default, so the endpoint stays disabled until staging validation is complete.

**Worker implementation foundation added (repository only):**

- `workers/long-form-video/index.mjs` is a self-hosted Node worker using FFprobe/FFmpeg. It checks the downloaded object's actual byte count, probes duration/dimensions/codec, enforces the approved 720p/1080p caps and 900-second limit, transcodes an MP4 rendition with tier-specific bitrate ceilings (720p: 600 kbps target / 700 kbps max with 64 kbps audio; 1080p: 1,300 kbps target / 1,500 kbps max with 96 kbps audio), verifies the output rendition itself stays within the same tier's file-size cap, creates a JPEG thumbnail, and only then attempts the `ready` transition.
- `workers/long-form-video/Dockerfile` packages FFmpeg without selecting a paid media vendor.
- The worker streams source downloads and rendition uploads to avoid holding entire 100–200 MiB files in memory. It waits for Storage to confirm that the signed upload has completed before claiming a row, and claims with a conditional `uploading` status update to reduce duplicate processing.
- Processing claims record `processing_started_at`; jobs stuck in `processing` for over two hours are conditionally marked failed and their source/playback/thumbnail objects are removed. Invalid or failed source uploads and partial renditions are also removed.
- `supabase/functions/long-form-video-playback-url/index.ts` authenticates the viewer, reads only `ready` rows through the viewer's RLS context, rate-limits requests (60 per account per 10 minutes), and then issues a five-minute signed URL for the stored rendition.
- The SQL adds RLS-backed `SECURITY INVOKER` upload/playback rate-limit RPCs and defense-in-depth checks for the 200 MiB declared upload ceiling and maximum 1080-pixel height.
- `tests/longFormVideoWorker.test.mjs` covers both size boundaries, portrait/square rejection, >1080p rejection, and the 15-minute limit. The contract tests also check the playback authorization path. Both are included in `npm run test:unit`.

**Still required before any playable release:** staging validation of Supabase Storage HEAD/streamed download/streamed upload/delete and signed-URL behavior; review and hardening of worker privileges; stuck-`processing` reaper and orphan-rendition cleanup; concurrency/disk/CPU quotas; security review of untrusted media parsing; moderation/takedown; real sample-based end-to-end tests; and a deployment decision. The current profile VIDEOS tab remains a placeholder. The worker is not deployed, uploads remain feature-gated off, and no Supabase migration or production service has been changed.

No SQL was applied to a Supabase project, no Edge Function was deployed, and no external/paid media processor was selected.
