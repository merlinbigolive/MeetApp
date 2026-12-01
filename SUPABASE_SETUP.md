# USay Supabase setup

The app code reads only these Expo public environment variables:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

Do not add a Supabase account password, database password, or `service_role` key to the app or Expo public variables.

## 1. Apply the database schema

1. Open the USay Supabase project.
2. Open **SQL Editor** and create a new query.
3. Copy the complete contents of `schema.sql` from this repository.
4. Run it once and confirm that it completes without an error.

The SQL enables row-level security and adds owner/visibility policies for profiles, follows, posts, comments, verification plans, and subscriptions. Review the SQL output before continuing. It is safe to re-run because the policies are dropped before being recreated.

## 2. Add Expo environment variables

1. Open the Expo project **meetapp**.
2. Open **Environment variables**.
3. Add `EXPO_PUBLIC_SUPABASE_URL` using the project's Supabase Project URL.
4. Add `EXPO_PUBLIC_SUPABASE_ANON_KEY` using the Supabase publishable/anon client key.
5. Add both variables to the **preview** environment used by the APK build. Add them to production too if/when production builds are used.
6. Save the variables. A new app build is required for the native app to receive changed build-time environment variables.

Never use the Supabase `service_role` key in an Expo variable beginning with `EXPO_PUBLIC_`.

## 3. Configure temporary Google sign-in

The current MEEi login screen uses **Continue with Google**. Phone OTP is intentionally deferred until the app is ready for its final authentication setup.

1. In Google Cloud Console, create an OAuth 2.0 Client ID for a **Web application** and configure the OAuth consent screen.
2. Add this exact authorized redirect URI to the Google OAuth client: `https://<your-project-ref>.supabase.co/auth/v1/callback`.
3. In Supabase, open **Authentication → Providers → Google**, enable Google, and enter the Google Web Client ID and Client Secret.
4. In Supabase, open **Authentication → URL Configuration** and add the app callback URL `meetapp://auth/callback` to the allowed redirect URLs.
5. Keep the Supabase Project URL and publishable/anon key in the Expo preview environment. Never put the Google Client Secret or Supabase service-role key in the app or an `EXPO_PUBLIC_` variable.
6. Rebuild the Android APK after the OAuth provider and redirect settings are saved.

Google OAuth provider credentials and redirect allow-list settings are external dashboard configuration. They are not committed to this repository and must be configured before Google sign-in can work on a device.

## 4. Verify

After the Google provider and redirect URLs are configured and a new preview APK is built:

1. Open MEEi and tap **Continue with Google**.
2. Choose a Google account and approve the sign-in request.
3. Confirm the browser returns to MEEi and the app opens.
4. Confirm a new Google account gets a MEEi profile automatically.
5. Sign out and sign back in with the same Google account; confirm the same MEEi profile opens.

## Current implementation boundary

Email OTP and basic profile text sync are implemented in the app code. Avatar, cover media, and post media are still stored locally on the device; Supabase Storage upload and media URL sync are not yet implemented. The database schema and policies in this repository are not active in the Supabase project until the SQL is run there.
