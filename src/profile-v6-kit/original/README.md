# MEEi Creator Profile UI Kit v6 — Complete Documentation

## 1. Overview
**MEEi Creator Profile UI Kit v6** is a dark espresso-and-gold creator profile interface built for React Native + Expo SDK 54 + TypeScript (with a matching live preview experience). It presents a clean, focused user profile screen alongside rich interactive modals for profile editing, membership tier selection, and subscription administration.

### Key Highlights
- **Clean User-Facing Header**: No `Admin · ON/OFF` badge cluttering the main user profile screen; top-right displays only the glass **Edit Profile** pill (`Edit Profile`).
- **All 6 Social Icons Always Visible**: Instagram, TikTok, YouTube, Pinterest, X, and Email are rendered below the creator bio with tap-to-preview and open-link actions.
- **Golden Shine Membership Pill**: An animated gold shimmer badge beside the verified checkmark (`VIP SHINE`, `SVIP GOLD`, or `SUBSCRIBE`) that opens the membership tier picker.
- **Complete Admin Subscription Control Panel**: Accessible from outside the preview and from inside **Edit Profile**, supporting master subscription `ON/OFF`, `VIP` & `SVIP` toggles, price and billing cycle controls, user tier and duration assignment, and fail-closed `MAIN_ADMIN` vs `COUNTRY_ADMIN` scope validation.

---

## 2. Visual & Theme System (`src/theme/espressoGoldTheme.ts`)

### Color Palette
| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `canvasBase` | `#171311` | Primary dark espresso screen background |
| `cardSurface` | `#241E1A` | Standard card & sheet surface |
| `cardSurfaceElevated` | `#2D2520` | Elevated banners & highlighted rows |
| `glassPill` | `rgba(28, 23, 20, 0.72)` | Translucent pill button fill over cover imagery |
| `glassPillBorder` | `rgba(255, 248, 238, 0.14)` | Subtle light border on glassmorphic pills |
| `hairline` | `rgba(247, 238, 226, 0.10)` | Low-contrast dividers and card borders |
| `creamPrimary` | `#FBF6EF` | Primary headings and high-contrast text |
| `creamSecondary` | `#D8CFC4` | Body copy, taglines, and secondary labels |
| `creamMuted` | `#9E9387` | Captions, metadata, and placeholders |
| `verifiedBlue` | `#2D8CFF` | Verified creator checkmark badge |
| `goldLight` | `#FFF0B8` | Highlighted plan labels and gold accents |
| `goldMid` | `#E6B84C` | Primary gold action buttons and active borders |
| `goldRich` | `#B8841E` | Deep gold gradient mid-stop |
| `goldDark` | `#69470A` | Dark gold shadow/accent tone |
| `success` | `#34C759` | Active plan / enabled state indicator |
| `danger` | `#FF453A` | Scope lock / disabled warning text |

### Radii & Spacing
- **Card Radius**: `16`
- **Small Button Radius**: `10`
- **Pill / Avatar Radius**: `999`
- **Spacing Scale**: `xs: 6`, `sm: 10`, `md: 14`, `lg: 18`, `xl: 24`

### Media Presets
- **Cover Presets**: `Santorini Sunlit`, `Amalfi Coast`, `Golden Terrace`
- **Avatar Presets**: `Studio Portrait`, `Coast Editorial`

---

## 3. Data Models & Types (`src/types/creatorProfile.ts`)

- **`SubscriptionTier`**: `'FREE' | 'VIP' | 'SVIP'`
- **`PaidSubscriptionTier`**: `'VIP' | 'SVIP'`
- **`AdminRole`**: `'MAIN_ADMIN' | 'COUNTRY_ADMIN'`
- **`SocialPlatformId`**: `'instagram' | 'tiktok' | 'youtube' | 'pinterest' | 'x' | 'email'`
- **`SubscriptionPlanConfig`**: Stores `tier`, `label`, `badgeLabel`, `enabled`, `price`, `currency`, `billingCycle` (`'monthly' | 'yearly'`), and `perks`.
- **`AdminSubscriptionState`**: Stores `masterEnabled`, `plans` map (`VIP` and `SVIP`), and `auditNote`.
- **`CreatorProfileData`**: Holds creator identity (`id`, `publicUserId`, `countryCode`, `name`, `handle`, `tagline`, `bio`, `verified`), membership state (`subscriptionTier`, `subscriptionExpiryLabel`), visual assets (`avatarUri`, `coverUri`, `scriptOverlayText`, `footerBrandText`), and content sections (`socialLinks`, `highlights`, `featuredVideo`, `latestPosts`, `favoriteItems`).

---

## 4. Screen & Component Architecture

### `src/screens/CreatorProfileScreen.tsx`
Orchestrates the full scrollable creator profile and manages state for:
- Profile data (`CreatorProfileData`)
- Admin subscription settings (`AdminSubscriptionState`)
- Favorites shopping bag selection (`bagIds`)
- Modals: `EditProfileModal`, `AdminSubscriptionPanelModal`, membership tier sheet, and social link preview modal.

### `src/components/SocialLinksRow.tsx`
- Renders all **6 social links** (`Instagram`, `TikTok`, `YouTube`, `Pinterest`, `X`, `Email`) as circular `36x36` buttons below the creator bio.
- Supports press scale feedback and opens a preview modal with **Open Link** and **Done** actions.

### `src/components/GoldenShineSubButton.tsx`
- Uses `expo-linear-gradient` and `react-native-reanimated` (`withRepeat` + `withTiming`) to animate a diagonal light sweep across a rich gold gradient pill.
- Displays the active tier badge (`VIP SHINE`, `SVIP GOLD`, or `SUBSCRIBE`) and optional formatted price label (e.g., `VIP SHINE · $9.99`).

### `src/components/EditProfileModal.tsx`
- Bottom-sheet editor allowing updates to:
  - Cover backdrop & profile avatar presets
  - Display name, role/tagline, and bio
  - Verified creator badge toggle
  - Social link handles, URLs, and platform switches
  - Direct launch into the **Admin Subscription Control Panel**

### `src/components/AdminSubscriptionPanelModal.tsx`
- Provides administrative controls for:
  - Switching actor role between `MAIN_ADMIN` and `COUNTRY_ADMIN`
  - Testing regional scope lock (`IN`, `AE`, `US`) with a fail-closed guard when a `COUNTRY_ADMIN` region does not match the user's `countryCode`
  - Toggling the master subscription feature `ON/OFF`
  - Assigning `FREE`, `VIP`, or `SVIP` to the user along with validity duration (in days)
  - Toggling `VIP` and `SVIP` plan availability, editing prices, and switching between `/monthly` and `/yearly` billing cycles

---

## 5. Folder & File Map

```text
meei-creator-profile-v6-complete/
├── App.tsx
├── package.json
├── tsconfig.json
├── README.md
└── src/
    ├── components/
    │   ├── AdminSubscriptionPanelModal.tsx
    │   ├── EditProfileModal.tsx
    │   ├── GoldenShineSubButton.tsx
    │   ├── SocialLinksRow.tsx
    │   └── index.ts
    ├── data/
    │   └── demoCreatorProfile.ts
    ├── screens/
    │   ├── CreatorProfileScreen.tsx
    │   └── index.ts
    ├── theme/
    │   └── espressoGoldTheme.ts
    └── types/
        └── creatorProfile.ts
```

---

## 6. Running & Typechecking
- Install dependencies: `npm install`
- Run TypeScript typecheck: `npm run typecheck`
- Start Expo dev server: `npm start` (or `npm run android` / `npm run ios`)