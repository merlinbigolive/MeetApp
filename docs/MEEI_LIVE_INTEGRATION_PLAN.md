# MEEi Live — UI integration plan and compatibility gate

Branch: `work/meei-discuss-live-isolated-review`

Status: integration preparation started; this document is not a claim that the Gemini screens have already been integrated.

## Locked boundaries

- Do not modify the opening experience, its animation/background/effects, Gmail/Google OAuth, `AuthGate`, or `index.js`.
- Do not modify production Supabase, apply SQL, deploy Edge Functions, or change live credentials.
- Do not merge this branch or create a paid build without explicit approval.
- Preserve the existing MEEi Live streaming implementation and Live House product requirement. The Live House tile must be labelled `Live House` and use ID `LiveHouse`.
- “Discuss” is only the source conversation/PDF label; this is the MEEi Live feature, not a new Discuss tab.

## Repository compatibility findings

- The app entry is a custom React Native tab/state composition in `App.tsx`; the current tab union includes `Live`.
- `App.tsx` already owns the Live tab screen and opens the existing `LiveBroadcastModal`.
- `LiveBroadcastModal.tsx` is the existing LiveKit room/streaming integration. Keep it as the streaming boundary until a replacement is independently reviewed and tested.
- The repository does not declare `@react-navigation/native` or `@react-navigation/native-stack`, and no root `NavigationContainer` / `createNativeStackNavigator` was found in the reviewed tree.
- Therefore, mounting Gemini's `DiscussLiveNavigator` directly as a second React Navigation root is not a safe integration. It risks duplicate navigation/back handling and requires undeclared dependencies.
- The current package manifest is Expo SDK 54 / React Native 0.81.5. Every Gemini import must be checked against this exact dependency set before adding packages.

## Gemini source inventory and intended mapping

The 20 source units previously supplied by the founder are understood as one MEEi Live feature set:

| Source unit | Intended integration responsibility |
|---|---|
| `src/theme/meeiTokens.ts` | Map design tokens to existing app theme without changing global theme defaults |
| `src/types/discussLive.ts` | Feature-only TypeScript contracts |
| `src/services/discussLiveService.ts` | Service boundary; no production schema assumptions until backend review |
| `src/hooks/useDiscussRoom.ts` | Room state lifecycle; adapt to existing Live session ownership |
| `src/components/discuss/DiscussStateViews.tsx` | Loading, empty, error and unavailable states |
| `src/components/discuss/DiscussEntryBanner.tsx` | Live entry/banner surface |
| `src/components/discuss/CategoryChips.tsx` | Live discovery filters |
| `src/components/discuss/DiscussionCard.tsx` | Discovery/list card |
| `src/components/discuss/SpeakerStageGrid.tsx` | Speaker/host stage presentation |
| `src/components/discuss/RoomChatFeed.tsx` | Room chat presentation; server membership remains authoritative |
| `src/components/discuss/ParticipantsSheet.tsx` | Participant list and sheet |
| `src/components/discuss/ModerationMenuModal.tsx` | Moderation UI; server authorization remains authoritative |
| `src/screens/discuss/DiscussLiveHomeScreen.tsx` | Live home content hosted inside the existing Live tab |
| `src/screens/discuss/DiscussSearchScreen.tsx` | Live discovery search state/screen |
| `src/screens/discuss/CreateDiscussScreen.tsx` (15A–15C) | Live creation UI; must preserve age eligibility and existing start/activate security gates |
| `src/screens/discuss/LiveDiscussionRoomScreen.tsx` | Room presentation; adapt to the existing LiveKit room boundary |
| `src/screens/discuss/DiscussionDetailsScreen.tsx` | Live detail surface |
| `src/screens/discuss/UpcomingDiscussionsScreen.tsx` | Upcoming Live/discussion listing |
| `src/screens/discuss/DiscussNotificationsScreen.tsx` | Live-specific notification surface |
| `src/navigation/DiscussLiveNavigator.tsx` | Route inventory only; translate destinations into the existing app's local screen/state navigation rather than mounting a second navigation root |

## Integration sequence

1. Recover and verify the exact 20 Gemini source bodies and their complete import graph. Preserve the originals; do not recreate missing code from filenames or summaries.
2. Build a file/import inventory: external packages, Expo modules, native modules, assets, route names, screen params, service calls, and environment variables.
3. Create a feature-local adapter to the existing Live tab's navigation/state model. Do not replace the app's root navigation or add an undeclared navigation stack.
4. Adapt theme tokens locally; do not globally restyle unrelated pages.
5. Integrate presentation components and screens incrementally, starting with state views and discovery cards.
6. Connect create/join/room/chat/moderation actions only through reviewed server APIs. Client-side IDs, role flags, or membership state are never authorization.
7. Keep age-verified 18+ enforcement as a hard release gate for all Live entry, hosting, watching, joining, PK, reconnect and renewal paths. Do not expose Live broadly while this server-side gate is incomplete.
8. Keep the Live House feature explicitly represented as `Live House` / `LiveHouse`; do not create a decorative placeholder that appears functional.
9. Run typecheck, unit tests, Expo checks, Android build, and targeted device checks only after code integration is complete. Report each actual result separately.

## Current blocker to source-level integration

The current isolated branch tree contains the existing app and Live implementation, but does not contain the 20 Gemini source files. A targeted search of the accessible conversation/Library index also did not return the exact source bodies. This does not mean the founder never supplied them; it means they are not currently available to the integration workspace for safe, exact import. Do not fabricate replacements or claim the original Gemini UI has been integrated.

Until the exact source bodies are accessible, safe work is limited to architecture mapping, compatibility review, and preparation of the adapter boundary. The next source-level step is to ingest the already-supplied files into the isolated branch when their exact content is available, without asking the founder to re-specify the feature or design.

## Verification boundary

This plan is documentation-only. No app source, package manifest, SQL, production Supabase object, Edge Function, authentication flow, opening experience, merge, deployment, or APK was changed or performed.
