# MEEi Profile v6 source-preservation layer

These files are copied from the approved `merlinbigolive/PRODUCT` Profile v6 kit so its original theme tokens, social icon-row presentation, and animated golden subscription pill remain available for faithful integration.

**Core presentation and the v6 edit shell are now wired into the active Profile screen.** `screens/MEEiCreatorProfileV6.tsx` is the prop-driven owner/visitor presentation. `components/MEEiEditProfileModalV6.tsx` supplies the v6-styled edit sheet and real avatar/cover media controls. Both use MEEi profile state and existing persistence/media handlers. This remains a partial visual port; do not call the full v6 kit complete until the remaining original content-section layout is compared and integrated.

- Keep the v6 espresso/gold palette and spacing tokens unchanged.
- Keep the real MEEi cover gallery capped at three items (positions 0–2) in the owner editor, visitor presentation, adapter and database constraints.
- Keep the social icon row's 36px circular buttons, spacing, pressed feedback, and original icon sizing.
- Keep the golden shimmer component's visual treatment unchanged, but only render a membership/subscription badge when MEEi has a server-authoritative entitlement and approved subscription configuration.
- MEEi social data must come from the authenticated profile persistence layer, not the kit's demo profile. The active screen routes Edit Profile through App.tsx's existing session-guarded save flow and keeps the existing private-profile visibility checks.
- The v6 edit sheet uses real MEEi avatar/cover media and the existing owner/session-guarded `chooseMedia` and `removeMedia` handlers. The save action calls `saveProfile`; it does not write local-only demo state.
- The original four-column Latest Posts card treatment is mapped to real MEEi Posts/Reels only; View All navigates to the Posts tab. The footer uses the MEEi wordmark and the existing Policies & Terms modal; unsupported Contact text is omitted.
- Adapt the icon-row item data to MEEi's actual fields: Facebook, Instagram, Snapchat, YouTube, TikTok, X, Twitch, and Website. Do not show Email or Pinterest as replacements for MEEi's required links.
- Do not copy `demoCreatorProfile.ts`, fake highlights, sample videos, shop/favorite prices, or local-only admin subscription state into production. Sections without an authoritative MEEi data source must remain empty/withheld rather than using sample content.
- The original Highlights, Featured Video, and Shop My Favorites positions currently show honest no-content states. Do not infer a featured video from the latest upload, and do not show a View Shop action until a real MEEi storefront route exists.
- The approved Display Name style remains in the original v6 screen: 22px, weight 700, letter spacing 0.2, creamPrimary.

No Supabase production changes or APK builds are performed by this source-preservation step.
