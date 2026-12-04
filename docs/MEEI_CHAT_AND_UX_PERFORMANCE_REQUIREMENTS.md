# MEEi Chat and UX Performance Requirements

**Status:** Approved product requirements for future implementation. This document records intended behavior; it is not evidence that these features are already implemented.

## 1. Chat screen structure

MEEi should have one unified Chat screen, not separate personal and creator inboxes. The same request and conversation rules apply whether the sender is a follower, a Live viewer, a creator, or another ordinary user.

The unified Chat screen contains three distinct sections:

1. **Message Requests** — first-contact requests from users who are not yet in an accepted conversation.
2. **System Messages** — official MEEi system notifications and announcements, kept separate from user-to-user conversations.
3. **Main Chats** — accepted, ongoing user-to-user conversations.

Do not create a second creator-only inbox as part of this design.

## 2. First-contact message request rules

- A sender may submit only **one initial request message** while a request is pending.
- The recipient can view the request and choose to reply, ignore, delete, or block/report the sender.
- Sending a reply is the acceptance action: atomically convert/transfer the request into the normal Main Chats conversation.
- Once accepted, both users can exchange normal messages in Main Chats; subsequent messages must not continue appearing as new requests.
- If the recipient ignores or deletes the request, the sender must wait **24 hours** before submitting another request.
- The 24-hour cooldown starts from the server-recorded ignore/delete action and is enforced server-side, not by the device clock.
- After the cooldown expires, the sender may submit one new request message. The same rule applies again if that request is ignored/deleted.
- A blocked sender cannot send another request, even after the 24-hour cooldown.
- Rate limits, request state transitions, cooldown checks, and conversation creation must be protected against concurrent requests and retries. Use server-side authorization, atomic transitions, and idempotency; client-side checks are UX only.
- Do not allow a sender to bypass the one-message limit by editing/retrying the same request or by changing devices, reinstalling, logging out, or creating duplicate pending requests.
- Provide clear states and timestamps for pending, accepted, ignored/deleted, cooldown, blocked, and reported requests.
- Keep privacy, block, and report enforcement consistent across regular users and creators.

## 3. System Messages

- System Messages are a separate section on the same Chat screen.
- They are reserved for genuine MEEi-generated notifications such as account/security notices and official platform announcements.
- System messages must be clearly distinguished from user messages and must not be able to be spoofed by ordinary users.
- Delivery/read state and retention rules should be defined with the notification architecture.

## 4. One profile / creator identity

This chat decision does not, by itself, finalize whether Creator Mode has a separate public profile. Do not infer or implement a second public identity from the unified-chat requirement. Keep the profile/creator identity design as a separate product decision. Regardless of that decision, creator and ordinary-user first-contact messages must follow the same unified Chat screen and request rules above.

## 5. Scrolling and interaction quality

The app should feel smooth and production-quality, not like a static/demo prototype:

- Scrolling must remain smooth and consistent, without jerks, frame drops, unexpected jumps, or unnecessary loading flicker.
- UI transitions, gestures, and micro-interactions should be purposeful, natural, and responsive; avoid decorative animation that delays or obstructs tasks.
- Test relevant Android refresh rates (60/90/120 Hz where supported), lower-end devices, long lists, and repeated navigation.
- Use appropriate list virtualization, stable keys, memoization, and image sizing/caching where justified by profiling. Avoid premature optimization that harms correctness.

## 6. Photo/video upload experience

- Show an appropriate local preview before upload where applicable.
- Show real upload progress/status and prevent duplicate submissions.
- Keep the UI responsive; uploads must not freeze the screen.
- Provide clear success, failure, cancellation, and retry behavior.
- Handle slow or interrupted networks, app backgrounding/reopening, large videos, and expired upload sessions.
- Preserve the user's selected content and metadata when a retry is safe; avoid creating duplicate media records.
- Refresh the relevant profile/feed media view after a confirmed successful upload.

## 7. Profile edit and save experience

- Profile fields should respond smoothly and preserve user input during normal navigation and recoverable failures.
- Show a clear saving state and prevent accidental duplicate saves.
- Update the visible profile consistently after server confirmation; do not show a false success before persistence succeeds.
- Surface validation and network errors clearly, preserve unsaved edits where safe, and provide a retry path.
- Reopening the profile should load the saved server-backed state rather than relying only on stale local state.

## 8. Verification and acceptance

Before release, verify:

- Smooth scrolling on representative low-, mid-, and high-end Android devices and supported refresh rates.
- Large media upload, slow network, network interruption, retry, cancellation, and app background/reopen flows.
- Repeated profile saves, server failures, stale-session/account-switch protection, and reopening the profile.
- Message-request concurrency, duplicate-submit protection, exactly-one initial message, reply-to-accept transition, 24-hour cooldown using server time, block override, and cross-device behavior.
- RLS/server authorization prevents users from changing another user's request state, bypassing cooldowns, or forging System Messages.
- Automated tests cover the state machine and integration tests cover at least two distinct test accounts.

## 9. Implementation and release safety

- These are approved requirements, not claims of current implementation.
- Implement in isolated development/test environments first.
- Do not apply SQL migrations to the live Supabase project without explicit owner approval.
- Do not merge the draft PR or release the feature without required CI, security, integration, and device validation, followed by explicit owner approval.
