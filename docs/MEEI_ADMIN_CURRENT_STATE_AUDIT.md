# MEEi Admin Control Coverage — Initial Code Inventory

Date: 2026-11-30
Branch reviewed: `feature/premium-ludo-chess-games`
Scope: read-only source inspection of the current PR branch. This is not a production security certification and does not imply that draft SQL or Edge Functions are deployed.

## Confirmed existing admin-related implementation

### Games Marquee

- `GamesMarqueeAdminPanel.tsx` provides an in-app panel for creating, editing, publishing, pausing/resuming, and deleting plain-text announcements scoped to Ludo, Chess, or both.
- The panel calls the `games-marquee` Edge Function for admin list/upsert/delete actions.
- `supabase/functions/games-marquee/index.ts` verifies the bearer JWT with Supabase Auth and checks server-managed `app_metadata.meei_role` for `admin` or `super_admin` before admin actions.
- The SQL draft independently checks `auth.users.raw_app_meta_data` for the same role and restricts the privileged RPCs to service_role.
- The SQL draft records announcement snapshots in a private audit table.
- `docs/games-birthday-admin-marquee.md` states that the SQL and Edge Function are draft-only and have not been deployed/applied to production.

### User birthday settings

- `GamesBirthdaySettings.tsx` allows a user to save a birthday month/day and opt in/out of the Games ticker.
- The Edge Function derives the acting user ID from the verified JWT, not a client-supplied user ID.
- The SQL draft stores month/day only, not birth year, in a private table.

## Confirmed gaps against the owner-controlled A-to-Z requirement

1. The current source describes no general-purpose, central Admin Dashboard. The Games Marquee panel is a feature-specific panel.
2. The current marquee role check has only broad `admin` and `super_admin` values. A full owner identity/recovery model and granular permission matrix are not yet established by the inspected code.
3. The inspected panel is not evidence that Users, Content, Reels, Live, Games operations, VIP, Payments, Payouts, Creator referrals, App configuration, Notifications, Security, and Analytics are all centrally manageable.
4. A typed/versioned remote configuration service, client safe-default/cache policy, staged rollout, and rollback mechanism were not found in the inspected files.
5. A platform-wide immutable audit/event model and dual-approval workflow for high-risk actions were not established by the inspected files. The marquee draft has its own narrow audit table only.
6. The current marquee SQL/Edge Function draft must not be treated as production-ready or deployed merely because the source and CI tests exist.

## Required next inventory pass

Inspect every feature screen, hard-coded constant/business rule, Supabase table and RLS policy, Edge Function, and provider integration. For each capability, record:
- current source location and backend dependency;
- current client/server authority boundary;
- existing admin control, if any;
- proposed owner permission and validation;
- whether it can be safely remotely configured or requires code/native work;
- required audit, approval, rollback, and test coverage;
- production migration/deployment status.

## Safety boundary

This document is based on repository source inspection only. No Supabase production schema, auth metadata, provider credentials, production data, or deployment state was changed or inferred. All production changes remain subject to explicit owner approval.
