# Games birthday and admin announcement marquee

## Founder-approved product requirement

Display one premium horizontal scrolling announcement strip immediately above the Ludo board and immediately above the Chess board. The strip is shared in visual design across both games.

### Birthday announcements
- Automatically include users whose birthday is today, using their privately saved birthday month/day and the account's country code/flag.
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
- `GamesScreen.tsx` renders the ticker above both boards and requests the selected game's feed from the `games-marquee` Edge Function every 30 seconds. Birthday usernames are bold and country flags are included.
- `GamesBirthdaySettings.tsx` lets a signed-in user set their date and explicitly opt in/out. Only birthday month and day are stored in a private table; the birth year is never collected or stored.
- `GamesMarqueeAdminPanel.tsx` provides admin-only create, edit, publish, pause/resume and delete controls for plain-text announcements scoped to Ludo, Chess or both.
- Admin visibility in the app uses server-managed `app_metadata.meei_role`; the Edge Function verifies the user JWT and the SQL admin RPCs independently check the stored app metadata. The app currently has no general-purpose Admin Dashboard, so this Games Marquee panel is reachable from the Games page by authorized admins.
- `supabase_games_marquee_draft.sql` contains the private birthday storage, feed and admin RPCs. `supabase/functions/games-marquee/index.ts` implements the authenticated API. Neither is deployed or applied to production.
- Automated helper, Edge Function contract and PostgreSQL integration tests have been added. CI must pass before calling this implementation verified.
- The UI will show a neutral ticker message until the Edge Function and SQL draft are deployed together.
- No production Supabase schema changes or deployment are authorized by this draft.
