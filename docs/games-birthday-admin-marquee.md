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
- `GamesBirthdaySettings.tsx` is connected to the Games page. Signed-in users can save month/day, choose their IANA time zone, and explicitly opt in/out. The SQL stores only birthday month/day, never a birth year.
- `GamesMatchmakingSettings.tsx` is connected to the Games page so users can privately opt in/out and select male, female, or undisclosed matching preference. The backend never infers gender and does not expose the preference to opponents.
- `GamesMarqueeAdminPanel.tsx` is a draft admin UI component and is not reachable from the Games page. Admin access is deliberately fail-closed in both the Edge Function and SQL (`isAdmin` always denies; SQL checks `and false`). Do not treat legacy JWT claims or `app_metadata.meei_role` as authorization.
- The protected `main_admin` / country-scoped RBAC table and audit authorization still need to be designed, implemented, and verified before admin publishing can be enabled.
- `supabase_games_marquee_draft.sql` contains the private birthday storage, feed and admin RPCs. `supabase/functions/games-marquee/index.ts` implements the authenticated API. Neither is deployed or applied to production.
- Automated helper, Edge Function contract and PostgreSQL integration tests have been added. CI must pass before calling this implementation verified.
- The UI will show a neutral ticker message until the Edge Function and SQL draft are deployed together.
- No production Supabase schema changes or deployment are authorized by this draft.


### Edge Function CORS policy
- Games Edge Functions do not use wildcard CORS.
- Native Android requests without an `Origin` header continue to use the authenticated endpoints normally.
- Browser access is opt-in through the exact `GAMES_ALLOWED_ORIGIN` environment value (one complete HTTP(S) origin, with no path or trailing slash). If it is unset or invalid, no browser origin is allowed.
- Configure a real, approved web origin before enabling browser-based Games clients. Do not guess or use a wildcard origin.


### Matchmaking preference behavior
- Gender balancing is voluntary and private. Users may opt in or out and choose male, female, or undisclosed; no gender is inferred from profile data.
- The fair-match selector prefers balanced groups and avoids recent opponents where possible. If an eligible candidate has waited 30 seconds, queue age takes priority so matchmaking does not wait indefinitely. The default fallback is 30 seconds; an explicit server override may be configured.
