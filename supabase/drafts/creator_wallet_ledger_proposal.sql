-- MEEi creator wallet / currency ledger proposal
-- DESIGN DRAFT ONLY. DO NOT APPLY TO PRODUCTION.
-- No balances, gifts, earnings, Diamonds, SVIP points, transfers or payouts are activated by this file.
begin;

create table if not exists public.wallet_accounts (
  id uuid primary key default gen_random_uuid(),
  account_kind text not null check (account_kind in ('user','system')),
  user_id uuid references auth.users(id) on delete restrict,
  system_code text,
  currency text not null check (currency in ('BEANS','DIAMONDS','SVIP_POINTS')),
  bucket text not null check (bucket in ('AVAILABLE','HELD','PENDING')),
  created_at timestamptz not null default now(),
  constraint wallet_accounts_owner_kind_check check (
    (account_kind = 'user' and user_id is not null and system_code is null)
    or (account_kind = 'system' and user_id is null and system_code is not null)
  )
);
create unique index if not exists wallet_accounts_user_currency_bucket_uq
  on public.wallet_accounts(user_id, currency, bucket) where account_kind = 'user';
create unique index if not exists wallet_accounts_system_code_currency_bucket_uq
  on public.wallet_accounts(system_code, currency, bucket) where account_kind = 'system';

create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  source_event_type text not null,
  source_event_id text not null,
  transaction_group_id uuid not null default gen_random_uuid(),
  idempotency_key text not null,
  currency text not null check (currency in ('BEANS','DIAMONDS','SVIP_POINTS')),
  initiated_by uuid references auth.users(id) on delete restrict,
  reverses_transaction_id uuid references public.wallet_transactions(id) on delete restrict,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  constraint wallet_transactions_source_event_uq unique(source_event_type, source_event_id),
  constraint wallet_transactions_idempotency_uq unique(idempotency_key),
  constraint wallet_transactions_not_self_reversal check (reverses_transaction_id is null or reverses_transaction_id <> id)
);

create table if not exists public.wallet_entries (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.wallet_transactions(id) on delete restrict,
  account_id uuid not null references public.wallet_accounts(id) on delete restrict,
  amount_delta bigint not null check (amount_delta <> 0),
  created_at timestamptz not null default now(),
  constraint wallet_entries_transaction_account_uq unique(transaction_id, account_id)
);
create index if not exists wallet_entries_account_created_idx
  on public.wallet_entries(account_id, created_at desc);

create table if not exists public.creator_withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  creator_user_id uuid not null references auth.users(id) on delete restrict,
  currency text not null default 'BEANS' check (currency = 'BEANS'),
  amount bigint not null check (amount > 0),
  status text not null default 'REQUESTED'
    check (status in ('REQUESTED','UNDER_REVIEW','APPROVED','REJECTED','PROCESSING','PAID','FAILED','CANCELLED')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  completed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete restrict,
  decision_reason_code text,
  settlement_transaction_id uuid references public.wallet_transactions(id) on delete restrict,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  constraint withdrawal_completion_consistency check (
    (status = 'PAID' and completed_at is not null and settlement_transaction_id is not null)
    or (status <> 'PAID' and completed_at is null)
  )
);
create index if not exists creator_withdrawal_owner_created_idx
  on public.creator_withdrawal_requests(creator_user_id, requested_at desc);

alter table public.wallet_accounts enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.wallet_entries enable row level security;
alter table public.creator_withdrawal_requests enable row level security;

drop policy if exists wallet_accounts_select_own on public.wallet_accounts;
create policy wallet_accounts_select_own on public.wallet_accounts for select to authenticated
  using (account_kind = 'user' and user_id = (select auth.uid()));

drop policy if exists wallet_entries_select_own on public.wallet_entries;
create policy wallet_entries_select_own on public.wallet_entries for select to authenticated
  using (exists (
    select 1 from public.wallet_accounts a
    where a.id = wallet_entries.account_id and a.account_kind = 'user' and a.user_id = (select auth.uid())
  ));

drop policy if exists wallet_transactions_select_own on public.wallet_transactions;
create policy wallet_transactions_select_own on public.wallet_transactions for select to authenticated
  using (exists (
    select 1 from public.wallet_entries e
    join public.wallet_accounts a on a.id = e.account_id
    where e.transaction_id = wallet_transactions.id and a.account_kind = 'user' and a.user_id = (select auth.uid())
  ));

drop policy if exists creator_withdrawal_select_own on public.creator_withdrawal_requests;
create policy creator_withdrawal_select_own on public.creator_withdrawal_requests for select to authenticated
  using (creator_user_id = (select auth.uid()));

-- Enforce append-only journal rows, including against accidental privileged mutations.
create or replace function public.reject_wallet_ledger_mutation()
returns trigger
language plpgsql
as $
begin
  raise exception 'Wallet journal rows are immutable; post a compensating transaction instead.';
end;
$;

drop trigger if exists wallet_transactions_immutable on public.wallet_transactions;
create trigger wallet_transactions_immutable
  before update or delete on public.wallet_transactions
  for each row execute function public.reject_wallet_ledger_mutation();

drop trigger if exists wallet_entries_immutable on public.wallet_entries;
create trigger wallet_entries_immutable
  before update or delete on public.wallet_entries
  for each row execute function public.reject_wallet_ledger_mutation();

-- No client INSERT/UPDATE/DELETE policies are created.
-- Verify existing grants/default privileges in staging before any future deployment.
-- A trusted posting RPC must authenticate server-side, lock/recheck accounts, validate
-- account currency, require sum(amount_delta)=0 per transaction, and atomically write
-- the event header plus entries. It must enforce idempotency/source-event uniqueness.
-- It must reject client-provided balance, price, creator credit, status and score.
-- Posted entries are immutable; corrections use compensating reversal transactions.
-- A gift spanning Diamonds and Beans needs separately balanced currency transactions
-- linked by transaction_group_id; no conversion rate or creator-share formula is implied.
-- Withdrawal request is not payment; PAID requires authorized settlement and provider proof.

comment on table public.wallet_accounts is 'DESIGN PROPOSAL only; not activated.';
comment on table public.wallet_transactions is 'DESIGN PROPOSAL only; immutable header; trusted posting RPC required.';
comment on table public.wallet_entries is 'DESIGN PROPOSAL only; append-only balanced journal.';
comment on table public.creator_withdrawal_requests is 'DESIGN PROPOSAL only; request is not payout.';
rollback;
