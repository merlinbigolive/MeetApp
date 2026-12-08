# MEEi Profile v6 source-preservation layer

These files are copied from the approved `merlinbigolive/PRODUCT` Profile v6 kit so its original theme tokens, social icon-row presentation, and animated golden subscription pill remain available for faithful integration.

**Core presentation is now wired into the active Profile screen.** `screens/MEEiCreatorProfileV6.tsx` is the prop-driven presentation used for owner and visitor profiles. It intentionally contains no demo profile data and does not grant VIP/SVIP entitlements. This is a partial visual port; do not call the full v6 kit complete until the remaining original content-section layout is compared and integrated.

- Keep the v6 espresso/gold palette and spacing tokens unchanged.
- Keep the social icon row's 36px circular buttons, spacing, pressed feedback, and original icon sizing.
- Keep the golden shimmer component's visual treatment unchanged, but only render a membership/subscription badge when MEEi has a server-authoritative entitlement and approved subscription configuration.
- MEEi social data must come from the authenticated profile persistence layer, not the kit's demo profile. The active screen routes Edit Profile through App.tsx's existing session-guarded save flow and keeps the existing private-profile visibility checks.
- Adapt the icon-row item data to MEEi's actual fields: Facebook, Instagram, Snapchat, YouTube, TikTok, X, Twitch, and Website. Do not show Email or Pinterest as replacements for MEEi's required links.
- Do not copy `demoCreatorProfile.ts`, fake highlights, sample videos, shop/favorite prices, or local-only admin subscription state into production. Sections without an authoritative MEEi data source must remain empty/withheld rather than using sample content.
- The approved Display Name style remains in the original v6 screen: 22px, weight 700, letter spacing 0.2, creamPrimary.

No Supabase production changes or APK builds are performed by this source-preservation step.
