-- MEEi Creator Center schema draft
-- DESIGN ONLY. NOT A SUPABASE MIGRATION. DO NOT EXECUTE AGAINST ANY DATABASE.
-- Before implementation: generate a timestamped migration with Supabase CLI,
-- review the remote schema/migration history, then run only against a disposable local DB.
-- Production deployment requires separate explicit approval.

begin;

create schema if not exists creator_private;

-- Keep this schema outside the Supabase Data API exposed schemas.
-- No client role receives schema usage or table privileges.
revoke all on schema creator_private from public, anon, authenticated;
grant usage on schema creator_private to service_role;

create table creator_private.beans_ledger (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete restrict,
  beans_delta bigint not null check (beans_delta <> 0),
  entry_type text not null check (entry_type in ('gift_credit','gift_reversal','admin_adjustment','settlement_debit')),
  source_ref text not null,
  idempotency_key text not null,
  reference_rate_paise_per_bean bigint check (reference_rate_paise_per_bean is null or reference_rate_paise_per_bean >= 0),
  actor_user_id uuid references auth.users(id) on delete restrict,
  reason text,
  created_at timestamptz not null default now(),
  unique (creator_id, idempotency_key)
);
create index beans_ledger_creator_created_idx
  on creator_private.beans_ledger (creator_id, created_at desc, id desc);

create table creator_private.live_qualification (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete restrict,
  live_session_id uuid not null,
  activity_date date not null,
  policy_version text not null,
  qualified_minutes integer not null check (qualified_minutes between 0 and 1440),
  qualification_status text not null check (qualification_status in ('qualified','partially_qualified','excluded')),
  exclusion_reason text,
  calculation_ref text not null,
  calculated_at timestamptz not null default now(),
  unique (creator_id, live_session_id, policy_version)
);
create index live_qualification_creator_date_idx
  on creator_private.live_qualification (creator_id, activity_date desc);

create table creator_private.salary_statements (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete restrict,
  cycle_month date not null check (extract(day from cycle_month) = 1),
  revision integer not null check (revision > 0),
  policy_version text not null,
  qualified_beans bigint not null default 0 check (qualified_beans >= 0),
  qualified_live_minutes bigint not null default 0 check (qualified_live_minutes >= 0),
  qualified_live_days integer not null default 0 check (qualified_live_days between 0 and 31),
  salary_paise bigint not null default 0 check (salary_paise >= 0),
  status text not null check (status in ('pending_calculation','pending_review','approved','rejected','paid')),
  reviewed_by uuid references auth.users(id) on delete restrict,
  reviewed_at timestamptz,
  settlement_ref text,
  created_at timestamptz not null default now(),
  unique (creator_id, cycle_month, revision),
  check ((status <> 'paid') or (settlement_ref is not null and reviewed_at is not null))
);
create index salary_statements_creator_cycle_idx
  on creator_private.salary_statements (creator_id, cycle_month desc, revision desc);

create table creator_private.withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete restrict,
  requested_amount_paise bigint not null check (requested_amount_paise > 0),
  payout_method text not null,
  masked_destination text not null,
  status text not null check (status in ('requested','under_review','approved','rejected','processing','paid','cancelled')),
  created_at timestamptz not null default now()
);
create index withdrawal_requests_creator_created_idx
  on creator_private.withdrawal_requests (creator_id, created_at desc);

create table creator_private.withdrawal_events (
  id uuid primary key default gen_random_uuid(),
  withdrawal_id uuid not null references creator_private.withdrawal_requests(id) on delete restrict,
  actor_user_id uuid references auth.users(id) on delete restrict,
  from_status text,
  to_status text not null check (to_status in ('requested','under_review','approved','rejected','processing','paid','cancelled')),
  reason text,
  finance_reference text,
  created_at timestamptz not null default now()
);
create index withdrawal_events_request_created_idx
  on creator_private.withdrawal_events (withdrawal_id, created_at desc);

create table creator_private.premium_applications (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete restrict,
  category text not null check (length(trim(category)) between 1 and 80),
  contact_note text check (contact_note is null or length(contact_note) <= 2000),
  status text not null check (status in ('submitted','under_review','approved','rejected','withdrawn')),
  idempotency_key text not null,
  submitted_at timestamptz not null default now(),
  unique (creator_id, idempotency_key)
);
create index premium_applications_creator_submitted_idx
  on creator_private.premium_applications (creator_id, submitted_at desc);

create table creator_private.premium_application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references creator_private.premium_applications(id) on delete restrict,
  actor_user_id uuid references auth.users(id) on delete restrict,
  from_status text,
  to_status text not null check (to_status in ('submitted','under_review','approved','rejected','withdrawn')),
  reason text,
  created_at timestamptz not null default now()
);
create index premium_application_events_application_created_idx
  on creator_private.premium_application_events (application_id, created_at desc);

create table creator_private.creator_entitlements (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete restrict,
  entitlement_code text not null check (entitlement_code in ('vip','svip','verified_creator','premium_profile')),
  starts_at timestamptz not null,
  ends_at timestamptz,
  status text not null check (status in ('active','expired','revoked','pending')),
  issued_by uuid references auth.users(id) on delete restrict,
  source_ref text not null,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index creator_entitlements_creator_status_idx
  on creator_private.creator_entitlements (creator_id, status, ends_at);

create table creator_private.admin_audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  actor_role text not null,
  action text not null,
  target_user_id uuid references auth.users(id) on delete restrict,
  entity_type text not null,
  entity_id uuid,
  reason text not null,
  before_state jsonb,
  after_state jsonb,
  request_id text,
  created_at timestamptz not null default now()
);
create index creator_admin_audit_target_created_idx
  on creator_private.admin_audit_events (target_user_id, created_at desc);
create index creator_admin_audit_actor_created_idx
  on creator_private.admin_audit_events (actor_user_id, created_at desc);

-- Defense in depth: these tables are private and not granted to client roles.
-- RLS is still enabled for service-side access patterns and future controlled RPCs.
alter table creator_private.beans_ledger enable row level security;
alter table creator_private.live_qualification enable row level security;
alter table creator_private.salary_statements enable row level security;
alter table creator_private.withdrawal_requests enable row level security;
alter table creator_private.withdrawal_events enable row level security;
alter table creator_private.premium_applications enable row level security;
alter table creator_private.creator_entitlements enable row level security;
alter table creator_private.admin_audit_events enable row level security;

-- No anon/authenticated policies and no client grants are intentional.
-- Read access will be exposed only through reviewed SECURITY DEFINER RPCs
-- that derive creator_id from auth.uid(), mask payout data, and validate role scope.
revoke all on all tables in schema creator_private from public, anon, authenticated;
revoke all on all sequences in schema creator_private from public, anon, authenticated;
grant select, insert, update, delete on all tables in schema creator_private to service_role;

-- Append-only evidence tables: corrections/reviews are new rows/events, never edits.
create or replace function creator_private.reject_immutable_row_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog, creator_private
as $
begin
  raise exception 'This Creator Center record is immutable; append a correction or event instead.'
    using errcode = '55000';
end;
$;

create trigger beans_ledger_immutable
  before update or delete on creator_private.beans_ledger
  for each row execute function creator_private.reject_immutable_row_mutation();
create trigger live_qualification_immutable
  before update or delete on creator_private.live_qualification
  for each row execute function creator_private.reject_immutable_row_mutation();
create trigger salary_statements_immutable
  before update or delete on creator_private.salary_statements
  for each row execute function creator_private.reject_immutable_row_mutation();
create trigger withdrawal_events_immutable
  before update or delete on creator_private.withdrawal_events
  for each row execute function creator_private.reject_immutable_row_mutation();
create trigger premium_applications_immutable
  before update or delete on creator_private.premium_applications
  for each row execute function creator_private.reject_immutable_row_mutation();
create trigger premium_application_events_immutable
  before update or delete on creator_private.premium_application_events
  for each row execute function creator_private.reject_immutable_row_mutation();
create trigger creator_entitlements_immutable
  before update or delete on creator_private.creator_entitlements
  for each row execute function creator_private.reject_immutable_row_mutation();
create trigger admin_audit_events_immutable
  before update or delete on creator_private.admin_audit_events
  for each row execute function creator_private.reject_immutable_row_mutation();

commit;

-- Implementation blockers (do not infer policy from these table shapes):
-- * Complete approved Beans/salary target schedule and earning-type eligibility.
-- * Qualified Live days/hours, room eligibility, anti-abuse and timezone rules.
-- * Salary review, correction, payout and dispute workflow.
-- * Withdrawal limits, debit timing, fees, destination verification and payout methods.
-- * Premium eligibility/application review and admin authority matrix.
-- * Retention/deletion requirements for financial and audit records.
