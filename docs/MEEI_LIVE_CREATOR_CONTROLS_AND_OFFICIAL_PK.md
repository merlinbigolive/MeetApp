# MEEi Live Creator Controls and Official PK — Approved Specification

Status: product specification approved by the founder; implementation is in progress. The branch now contains an initial scheduled-request backend and creator UI flow, but these changes are not yet CI-verified, staging-tested, deployed, or production-ready.
Scope: creator-side controls inside an active MEEi Live broadcast. This document records the approved layout and rules; it does not claim that the controls or Official PK scheduling are implemented.

## Shared Live navigation

Use the same five-position bottom navigation for both the creator and viewer inside an active Live broadcast. Keep the same order, icon treatment, spacing, and premium dark card surface on both sides. Do not add text labels beneath the icons.

1. Message/Comment field — a long, thin, wide rectangular composer embedded as the first navigation item. Creator placeholder: **Write a Message**. Viewer placeholder: **Write a Comment**. Submitting sends to the existing public Live chat.
2. Three-line Creator Tools Menu — contains only tools directly related to the creator's active Live broadcast, in this order: **INBOX**, **LIVE EFFECTS**, **FLIP CAMERA**, **MICROPHONE**, **COMMENTS**, **SHARE LIVE**, **MODERATION**, and **LIVE SETTINGS**. Do not include Games, general app settings, or unrelated destinations. Games remain on the dedicated GAMES page. Keep every item in the premium modern MEEi visual language. A control must not be presented as operational until its real handler and lifecycle are implemented and verified.
3. Guest Live — opens two distinct choices:
   - Audio Guest: invited guest joins by microphone/audio only.
   - Video Guest: invited guest joins with camera and microphone.
4. PK — displays bold **PK** lettering with P and K in two different colours; opens the PK hub where the viewer/creator role permits.
5. Gift Box — gift icon only. Sending remains disabled until the secure server-side Diamonds/Beans ledger is ready; never debit or credit a balance before then.

The Message/Comment composer is the only text-bearing item in the navigation. Do not add labels below any icon. Preserve Android safe-area clearance and keep the dock from obscuring the comment list, video, or keyboard.

## Live comment replies

- Any permitted Live participant, including the creator, may tap another user's comment and reply to that exact comment.
- Replies visibly tag the original author using their @username and remain linked/threaded beneath the parent comment.
- Replying does not create a private message. It remains in the public Live chat.
- Apply existing block, mute, kick, deletion, and moderation restrictions to both parent comments and replies.
- Do not allow replies to deleted or otherwise unavailable parent comments.
- Keep the author identity and reply relationship server-authoritative; do not trust client-supplied usernames or parent ownership.

## Implementation status

The shared five-position visual dock and role-specific composer placeholders have been added to the app source. The creator menu now presents the approved Live-only tool list. Inbox navigation and the Comments visibility toggle are connected; Live Effects, Flip Camera, Microphone, Share Live, Moderation entry point, and Live Settings still require real handlers and verification. Do not describe placeholder actions as functional. Audio/Video Guest invitation flow, viewer PK request flow, and threaded reply/tag backend are not yet implemented or verified. Gift sending remains inactive pending the verified ledger.

## PK hub

The PK hub has two top-level choices: **1V1** and **Official PK**. A settings gear in the PK hub opens incoming-request preferences.

### 1V1

- Duration is mandatory and has exactly these options: 3, 5, 10, or 15 minutes.
- Show a country selector and a list of hosts who are currently live in the selected country.
- Changing country refreshes the list for that country. The list must be based on verified current live sessions, not profile presence or stale cached sessions.
- Each eligible host has a Connect action.
- Connect sends a PK invitation to that host. The recipient sees an on-screen invitation with Accept and Reject.
- Start the PK only after both creators have accepted/been confirmed and both underlying Live sessions remain active.
- Use a server-authoritative start time and countdown; expiry ends the PK but does not end either creator's underlying Live session.

### Official PK

Show a request form in this order:

1. Select Host — opens a country selector and a list of currently live hosts for the selected country. Each host row has a Select action.
2. Select Date.
3. Select Time.
4. Select PK Duration — exactly 5, 10, 15, or 30 minutes.
5. Send Request — centered below the fields.

After Send Request, the selected host receives an on-screen Official PK request with Accept and Reject. The request must carry the selected host, scheduled date, scheduled time, and selected duration.

Display scheduled times clearly in the sender's and recipient's local time zones, while storing a canonical server timestamp/time-zone value to avoid cross-country ambiguity. A scheduled request must not silently start a PK: both creators must be available and the recipient must have accepted. If a creator's Live session has ended by the scheduled time, show a clear unavailable/reschedule state rather than starting against a stale session.

### Incoming PK request preferences

The settings gear inside the PK hub exposes two independent switches:

- Receive 1V1 PK Requests — ON/OFF.
- Receive Official PK Requests — ON/OFF.

Either preference can be enabled while the other is disabled. Enforce the preference server-side when creating/delivering incoming requests; hiding a prompt only in the client is insufficient. A disabled preference must not prevent the creator from initiating an outgoing request.

## Security and implementation requirements

- Treat the existing 1V1 PK backend as a foundation, not as proof that this new specification is complete.
- Update the 1V1 duration allowlist consistently in the client, Edge Function, SQL constraints/RPC validation, and tests to 3/5/10/15. Do not change only the UI.
- Official PK requires a separate server-authoritative scheduled-request model and state transitions. Validate authenticated sender, selected live host, recipient identity, request status, accepted response, schedule timestamp, duration allowlist, and both creators' live availability at execution time.
- Keep direct client writes to privileged PK state denied. Use authenticated Edge Function/RPC paths, row locking/atomic transitions, rate limits, audit events, and RLS.
- The recipient can accept or reject only a request addressed to them. Prevent self-invites, duplicate pending requests, conflicting simultaneous PKs, replayed responses, stale sessions, and timezone manipulation.
- Enforce the two incoming-request preferences server-side for both 1V1 and Official PK.
- Do not apply migrations to production as part of implementation without explicit authorization.
- Preserve the existing LiveKit rooms, credentials, moderation, chat, and Live session lifecycle. Ending a PK must not end the underlying broadcast.
- Add tests for all duration allowlists, country-filtered live-host eligibility, request authorization, both independent toggles, acceptance/rejection, schedule/time-zone handling, expired/stale sessions, duplicate requests, concurrency, and no unauthorized direct writes.

## Explicit duration matrix

| Flow | Allowed durations |
|---|---|
| 1V1 | 3, 5, 10, 15 minutes |
| Official PK | 5, 10, 15, 30 minutes |

The two duration sets are intentionally different.
