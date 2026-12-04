# MEEi long-form video processing worker

This is a self-hosted, vendor-neutral worker foundation. It uses FFmpeg/FFprobe and the Supabase service-role REST/Storage APIs; it does not require a paid media-processing vendor.

## Verified rules

- Landscape only; square and portrait videos are rejected.
- Maximum duration: 900 seconds (15 minutes).
- Verified source height up to 720 pixels: maximum source size 100 MiB.
- Verified source height above 720 and up to 1080 pixels: maximum source size 200 MiB.
- Sources above 1080 pixels high are rejected.
- The worker probes the downloaded object itself. Client-declared dimensions, duration, and size are not trusted.
- A row is marked `ready` only after playback MP4 and JPEG thumbnail uploads succeed.

## Deployment requirements

Build the container from this directory and deploy it to a private worker environment. Set:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (server secret only; never expose to the app)
- Optional `WORKER_POLL_MS` (default 5000)

Keep worker logs free of credentials, signed URLs, and user content. Restrict network egress and disk usage; the worker downloads the original to temporary disk and removes its work directory after processing.

## Important release gates

This is a first implementation foundation, not a production-ready deployment. Before enabling uploads:

1. Test the exact Supabase Storage upload/download API behavior in a disposable staging project.
2. Confirm the service-role worker is the only actor allowed to change `processing` / `ready` state and write rendition paths.
3. Add a retry/reaper process for rows stuck in `processing`, and orphan-object cleanup for partial rendition uploads.
4. Add worker concurrency limits, disk quotas, job timeouts, malware/container validation, moderation/takedown, and operational alerting.
5. Add staging tests with real MP4/MOV/WebM samples at both caps and boundary durations.
6. Deploy only after explicit project-owner approval. No Supabase migration or deployment is performed by this repository change.

The worker polls rows in `uploading`, claims them with a conditional status update, and processes one at a time per worker instance. Multiple instances may run; the conditional claim prevents two instances from claiming the same row simultaneously.
