# PRODUCT v6 Social Platform Decision

Date: 2026-12-06

The founder explicitly chose to keep the social platforms exactly as supplied in the PRODUCT v6 kit. Do not replace, relabel, remap, or add platforms during MEEi integration.

Approved kit platform set:
- Instagram
- TikTok
- YouTube
- Pinterest
- X
- Email

Interaction and visual rules:
- Preserve the original icon artwork, order, position, size, colour, and styling from PRODUCT v6.
- Icons remain visible whether their links are enabled or disabled.
- Enabled links with a nonblank URL may be opened.
- Disabled links or blank URLs must not be clickable.
- Do not apply muted, faded, opacity, or disabled-colour styling.
- Do not change any other PRODUCT v6 layout, theme, typography, spacing, animation, or visual effect.

This decision supersedes earlier compatibility notes that treated the platform-set mismatch as an unresolved approval question. It does not authorize a UI redesign or a change to the original PRODUCT repository.

The current inspected Supabase schema did not contain a verified persisted social-links table/columns. Therefore the v6 social-link editor must not claim that changes are saved to the account until an authenticated, authorized persistence path is approved and implemented. The existing v6 social row may be preserved visually, but do not invent persistence or expose client-controlled URLs as trusted data.

No production schema, data, storage, or user account was changed by recording this decision.


## Safe default implementation

The feature branch now seeds all six original platform descriptors in the safe profile defaults with empty handles, empty URLs, and `enabled: false`. This preserves the kit's icon row without restoring Maya's sample accounts or links. The existing `SocialLinksRow` keeps each icon in its original colour and disables presses for blank/disabled entries. This is a default-data correction only; it does not create a social-link database table or claim that user edits persist. The Creator Profile screen remains unmounted until the complete authenticated adapter is ready.


## Founder-approved Facebook addition (2026-12-06)

The founder subsequently approved adding Facebook to the Creator Profile social row. The final profile list is seven platforms, in this order: Facebook, Instagram, TikTok, YouTube, Pinterest, X, Email. The six original PRODUCT v6 platforms retain their original artwork, order relative to one another, styling, colour, and interaction behaviour; Facebook is added as the first item using the matching Ionicons `logo-facebook` glyph and the existing social icon-row styling. Facebook starts with an empty handle and URL and `enabled: false`, so it is visible but not clickable until a real link is supplied and enabled. This approval authorizes the one Facebook addition only; it does not authorize any other redesign or social-platform substitutions. No persistent social-link backend was created and no user data was changed.
