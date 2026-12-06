# MEEi Creator Studio UI/UX Kit (Independent Prototype)

This directory contains the standalone **MEEi Creator Studio** UI/UX design kit and frontend preview code for Android live-streaming workflows.

## Project Structure

- `App.tsx` — Root entry point wrapped in `SafeAreaProvider`.
- `src/theme/creatorStudioTheme.ts` — Dark Espresso & Gold palette, spacing, radii, and typography tokens.
- `src/types/creatorStudio.ts` — TypeScript types for modes, PK durations, seats, viewers, and UI states.
- `src/data/demoCreatorStudioData.ts` — Clearly separated sample preview data (dummy creators, sample viewers, bot/user IDs, preview gifts, and configurable punishment slots).
- `src/components/StudioPrimitives.tsx` — Reusable cards, buttons, section headers, state banners, and confirmation modals.
- `src/components/ViewerProfileAndManageModals.tsx` — Viewer profile popup with circular avatar, username, MEEi Public ID, `Manage` button, and moderation actions (`Kick Out`, `Mute / Unmute`, `Make Admin`, and reserved `Slot 4`).
- `src/screens/StudioHomeAndSetupsScreen.tsx` — Studio home and dedicated setups for **Live**, **1V1 PK** (Normal + Official), **Multi PK**, **Audio Room**, and **Private Room**.
- `src/screens/FullScreenLiveAndPunishmentScreen.tsx` — Full-screen live broadcast screen, top-left creator name + `Follow` button directly underneath, top-right viewer count (`788` sample) with `Real User IDs` vs `System Bot IDs`, exact left-to-right bottom bar, camera/mic controls inside the three-line menu, and **Punishment PK**.
- `src/navigation/CreatorStudioNavigator.tsx` — Top-level preview navigator and UI state switcher.

## How to Run

```bash
npm install
npx tsc --noEmit
npx expo start
```

## Boundaries

- Frontend UI/UX kit only; no real payment/Razorpay, phone OTP, payouts, fake live telemetry, or modifications to the main MEEi application repository.
