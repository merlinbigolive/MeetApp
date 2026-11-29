# Games birthday and admin announcement marquee

## Founder-approved product requirement

Display one premium horizontal scrolling announcement strip immediately above the Ludo board and immediately above the Chess board. The strip is shared in visual design across both games.

### Birthday announcements
- Automatically include users whose birthday is today, using their saved date of birth and the account's country code/flag.
- Message format: `🎂 Happy Birthday, @username 🇮🇳`.
- Render the username in bold; render the country flag beside it.
- Birthday visibility must be opt-in. If a user has not enabled birthday display, do not publish their birthday in the game marquee.
- Use the user's canonical profile username and country code from trusted server-side profile data, never client-supplied display values.
- Use the user's local calendar date where a trusted timezone is available; otherwise define and document a consistent server-side date policy before release.
- Do not expose full date of birth, birth year, or other private profile details in the public announcement.

### Admin announcements
- Add an admin-panel section named **Games Marquee**.
- Authorized admins can compose a plain-text announcement, preview it, choose whether it appears in Ludo, Chess, or both, publish it, pause/resume it, and set start/end time.
- Provide edit and delete controls, plus a clear active/inactive status.
- Enforce admin permissions server-side; never trust a client-side admin flag.
- Store who created/edited/published each message and timestamps for an audit trail.
- Validate and limit message length; render as plain text (no HTML or executable markup).

### Display and rotation
- Birthday and admin announcements share the same ticker and rotate fairly; neither category may permanently starve the other.
- Multiple birthdays on the same day must all be eligible to appear.
- Keep usernames bold and country flags visible in birthday items.
- The ticker must remain above the board and below the game header on both game screens.
- Respect reduced-motion/accessibility preferences where supported; provide readable static content to assist screen readers.

## Implementation status
- Added a visual marquee preview at the top of both Ludo and Chess game screens in `GamesScreen.tsx`.
- The current preview uses clearly illustrative placeholder text. It is not connected to real birthday data or admin announcements.
- Repository tree currently has no dedicated admin dashboard/panel screen. The admin-panel management UI, authorization integration, database persistence, birthday privacy preference, and live data feed remain pending.
- Do not claim the marquee is live until backend and admin panel are implemented and tested.
- No production Supabase schema changes or deployment are authorized by this draft.
