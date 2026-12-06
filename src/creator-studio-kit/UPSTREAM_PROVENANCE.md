# Creator Studio isolated compatibility copy

- Upstream repository: https://github.com/merlinbigolive/STUDIO
- Upstream branch: main
- Exact upstream commit: dee428ab5d2258c70b0f85dd094e1ceacd2fe112
- Host base commit: 080f61bf0f408e5629f88b863fdad8e166ae6022
- Working branch: audit/creator-studio-isolated-copy

Original source repository is untouched. Only import paths are normalized in this isolated copy; UI JSX, styles, labels and theme values are retained. This is a compatibility snapshot, not production wiring.

Do not import the preview navigator into the active app. The preview simulator, demo users/viewers/chat/gifts, local moderation, local PK and fixed private-room preview code are not production services. No LiveKit credentials are issued here. Production launch remains blocked pending authoritative server-side creator eligibility, scoped/auditable admin authorization and secure start/activate/lifecycle integration.

## Upstream provenance
- `App.tsx` → `preview/App.tsx` — blob `66a033490eb3ecac929e04e8820af4f9e1bdb1f4`
- `CreatorStudioNavigator.tsx` → `navigation/CreatorStudioNavigator.tsx` — blob `c05f991314887dec0ab21c425768e34b899390ed`
- `FullScreenLiveAndPunishmentScreen.tsx` → `screens/FullScreenLiveAndPunishmentScreen.tsx` — blob `347c76bae81103ddd2f58f4f1f9b5cc5be2e7c5b`
- `StudioHomeAndSetupsScreen.tsx` → `screens/StudioHomeAndSetupsScreen.tsx` — blob `da9fc422e5f95f4979f280ca584003d6e5b7240f`
- `StudioPrimitives.tsx` → `components/StudioPrimitives.tsx` — blob `46d0c59688714915100c17db09cbebf8865e1b6a`
- `ViewerProfileAndManageModals.tsx` → `components/ViewerProfileAndManageModals.tsx` — blob `656f89cd5b1e675bbd0cf2baeae61b1c0837e81b`
- `creatorStudio.ts` → `types/creatorStudio.ts` — blob `6a5932a879da3c855cb5dded5699bbbae1a797c6`
- `creatorStudioTheme.ts` → `theme/creatorStudioTheme.ts` — blob `ce2b147eb5653431c5cf3ab731ecbbff2dfa57b7`
- `demoCreatorStudioData.ts` → `data/demoCreatorStudioData.ts` — blob `f3f1c8fe3bb2e0b8363a3699ebea36faf1411df4`
- `README.md` → `UPSTREAM_README.md` — blob `ca51567a600727ff7933c343c0bd7f3164e98ec3`
- `package.json` → `UPSTREAM_PACKAGE_REFERENCE.json` — blob `b4f566f42e74600a9651ac15f46d9902556340eb`
- `tsconfig.json` → `UPSTREAM_TSCONFIG_REFERENCE.json` — blob `6b574f4ca32696ca12b4e69d00f1a4b05806c758`
