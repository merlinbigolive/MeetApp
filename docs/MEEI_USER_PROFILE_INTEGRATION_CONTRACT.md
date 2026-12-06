# MEEi Standard User Profile — Integration Contract & Regression Plan

Status: branch-only planning artifact. This is not a production implementation, database migration, or approval to merge.

## Scope and protected surfaces

- Applies only to the standard MEEi User Profile and Other User Profile.
- Preserve the existing Profile editor, account/business fields, country, privacy, activity status, profile media upload/removal, published-post loading, follow-request handling, block/report behavior, chat behavior, and Profile Settings.
- Keep the Creator Center kit and its original UI/design/behavior untouched. Do not add Referral Center or new Creator Center features.
- Keep the opening screen and Google Login unchanged.
- Do not rename the repository.
- Do not execute production SQL, change RLS/grants/storage policies, write production data, or add backend fields without separate approval.
- Keep PR #40 Draft/Open/Unmerged unless the user explicitly authorizes a merge.

## Active code contract observed in App.tsx

### Data and route ownership

- The active self-profile renderer is the inline `Profile` component and reads the signed-in user's loaded profile/media state.
- The active visitor renderer is the inline `OtherProfileScreen` component and reads `selectedProfile`, `otherProfileMedia`, and `otherPublishedPosts`.
- The visitor profile loader is keyed by `selectedProfile?.id` and `followedUserIds`.
- The existing cover-media cap is three. Keep the current `profile_media.position` range 0–2 and `usay-media` signed-URL flow.
- Keep own and visitor published-post collections distinct. Do not accidentally render the signed-in user's posts on a visitor profile or vice versa.

### Privacy and relationship rules

- A private visitor profile is locked unless the viewer is in `followedUserIds` (accepted follow).
- A pending follow request does not unlock cover media, posts, or private profile details.
- Preserve the existing private-profile early return in the visitor loader; it clears visitor media/posts and does not load those rows while locked.
- Preserve the visitor UI's pending-request state and cancel action.
- New follow requests must continue through `toggleFollow` / `request_profile_follow`; cancellation must preserve the existing `follows` delete behavior and error handling.
- Messaging must continue through `openChat`, including signed-in-session validation, self-chat prevention, pair ordering, and existing conversation reuse/create/retry behavior.
- Do not substitute the standalone prototype's optimistic local-only follow state or placeholder actions.

### Existing functionality that must remain connected

- Owner: Edit Profile, avatar selection, cover-media selection/removal, featured-media management, profile settings, blocked accounts, policies/terms, Creator Center entry, and confirmed Sign out.
- Visitor: back navigation, Follow/Requested/Following state, Message visibility, block action, website link, private-account lock state, published content, and existing post interaction handlers.
- Keep existing Settings action sheet and its current items; do not add a new navigation tab or duplicate Sign out elsewhere.

## Approved standard-profile presentation requirements

- No circular avatar and no banner/header/logo above the top media area in the final standard-profile presentation.
- Top edge-to-edge media carousel, maximum three items under the current active branch/database constraint; swipe between image/video items. Videos should autoplay only when the approved media component is wired and tested.
- Centered display name followed by Public User ID. Owner-only Change ID control; visitors see the ID only. Tapping the ID must not open edit.
- Follow and Message actions on visitor profiles. Subscription appears beside Message only when a trusted creator-subscription entitlement is available and enabled.
- Bio, website, and social links in this exact order: Facebook, Instagram, Snapchat, YouTube, TikTok, X. Email is not a social link.
- Stats labels: Fans, Following, Beans, Diamonds. Do not map Likes to Beans or Followers to Fans without an explicitly approved semantic mapping. Do not fabricate Beans/Diamonds balances.
- POSTS and VIDEOS tabs side-by-side. POSTS is the default and contains the mixed newest-first Posts/Reels feed. VIDEOS is a playable landscape 16:9 list, maximum 15 minutes, and must be entitlement-gated as specified for the applicable account type.
- Existing active upload limits and backend validation must be verified before presenting 720p/100 MB or 1080p/200 MB as enforced limits.

## Backend contract gates — currently unresolved

- Six social URL fields are not currently read/written by the active app and were not found in the live `public.profiles` schema. Do not add client reads/writes until schema, grants, RLS visibility, URL validation, and private-profile behavior are approved.
- No live Public User ID relation/column/routine was discovered in the catalog filters used by the read-only audit. The profile UUID is not the six-digit public ID. Do not display a fabricated ID or expose a Change ID action.
- Beans and Diamonds require an authoritative, access-controlled ledger/balance source. No such source is wired into the current profile adapter.
- Creator subscription state, verified/custom VIP status, video-tab entitlement, and birthday-marquee entitlement need trusted server-side contracts. Do not infer them from UI flags or client-provided props.
- The adapter currently returns these unresolved fields as null/disabled by design.

## Regression test matrix before UI routing

| Area | Test case | Required result |
|---|---|---|
| Route mode | Open own profile | Owner mode only; edit/media/settings actions remain available |
| Route mode | Open another user's profile | Visitor mode; no owner-only edit or media-management controls |
| Data isolation | Switch between two visitor profiles | Each profile shows only its own media, counts, and posts |
| Data isolation | Return from visitor profile to own profile | Own profile state is restored; no visitor data leakage |
| Privacy | Public visitor profile | Publicly readable content loads under existing policies |
| Privacy | Private profile, no follow | Covers/posts/details remain locked; no private rows are rendered |
| Privacy | Private profile, pending request | Still locked; request state is visible and cancellable |
| Privacy | Private profile, accepted follow | Approved content loads after accepted relationship is reflected |
| Follow | Follow public account | Existing server action succeeds before relationship state changes |
| Follow | Request private account | Pending state is shown; private content stays locked |
| Follow | Cancel pending request | Pending state clears; private content stays locked |
| Follow | Unfollow accepted account | Accepted relationship clears and private content is locked again |
| Follow errors | Follow RPC/delete fails | Error is surfaced; UI does not falsely claim success |
| Messaging | Public profile | Existing openChat flow opens or creates the correct conversation |
| Messaging | Private profile without accepted follow | Message action remains hidden/unavailable |
| Messaging | Private profile after accepted follow | Existing openChat flow is available |
| Messaging | Signed-out or unavailable auth | Existing safe sign-in/unavailable message is shown |
| Messaging | Open own profile chat | Self-chat is rejected |
| Media | 0, 1, 2, and 3 cover items | Correct edge-to-edge carousel and no overflow |
| Media | Attempt fourth cover item | Existing cap/validation prevents exceeding three |
| Media | Image and video cover | Correct renderer; video playback is muted/looping and cleaned up on unmount |
| Media | Remove a cover item | Existing storage/database removal path succeeds and remaining positions remain valid |
| Posts | Own profile | Own published posts only, newest first |
| Posts | Visitor profile | Visitor published posts only, newest first |
| Posts | POSTS tab | Mixed post/reel content appears in descending creation order |
| Videos | Eligible account | Only valid video posts appear in 16:9 playable list, within duration/size rules |
| Videos | Ineligible/normal account | Videos tab is not exposed if the approved entitlement rule excludes it |
| Social | Each of six approved links | Correct URL opens safely; empty or malformed URL is not rendered/opened |
| Identity | Public ID unavailable | No placeholder/fake numeric ID is displayed |
| Identity | Owner vs visitor | Change ID appears only for owner after trusted ID contract exists |
| Stats | Fans/Following | Values use correct authoritative counts and do not relabel Likes as Fans |
| Stats | Beans/Diamonds unavailable | Show unavailable state or omit; never display fabricated zero |
| Settings | Profile Settings | Existing action sheet and all current items remain unchanged |
| Sign out | Cancel confirmation | Session remains active |
| Sign out | Confirm sign out | Supabase signOut runs; errors are surfaced |
| Protected UI | Creator Center | Original kit screen and behavior remain unchanged |
| Protected UI | Opening and Google Login | Visuals, copy, and auth flow remain unchanged |
| Release | Android build and device test | Required before declaring profile integration complete |

## Implementation sequence after the contract

1. Add focused regression coverage for adapter privacy/mode/data-isolation behavior using the repository's existing test setup if one exists. Do not add a new test framework or dependency without review.
2. Reconcile the adapter input/output contract with the exact active App.tsx state and route props.
3. Integrate presentation in small, reviewable changes, wiring existing callbacks rather than duplicating backend logic.
4. Keep social URLs, Public User ID, balances, subscription, and VIP gates unavailable until their backend contracts are separately approved and verified.
5. Run TypeScript and dependency checks, Android release build, then on-device owner/visitor regression tests.
6. Keep the PR unmerged until explicit user authorization.

## Known current limitations

- The active legacy self-profile still includes a circular avatar, a MEEi header, Followers/Following/Likes stats, and legacy visitor placeholder actions in its non-owner branch. These do not yet satisfy the approved final standard-profile presentation.
- The active visitor screen has working follow/chat handlers and a private-profile gate, but its current presentation is still legacy.
- The standalone `UserProfileScreen.tsx` remains a disconnected prototype and must not be routed as a finished replacement.
- The pure adapter is not connected to either active route.
- CI TypeScript/dependency checks passed on code commit `169f5448fe70faef3c6ec47d40632b6bd6140fbb`; the later `5401f4d` change was documentation-only and was not represented by those earlier CI run IDs.
- No Android APK/device test or production database change has been performed for this profile work.
