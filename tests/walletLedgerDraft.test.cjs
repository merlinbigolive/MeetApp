const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const sql = readFileSync(
  join(__dirname, '..', 'supabase', 'drafts', 'creator_wallet_ledger_proposal.sql'),
  'utf8'
);
const rpcDesign = readFileSync(
  join(__dirname, '..', 'docs', 'MEEI_WALLET_POSTING_RPC_DESIGN.md'),
  'utf8'
);
const giftContract = readFileSync(
  join(__dirname, '..', 'docs', 'MEEI_LIVE_GIFT_EVENT_CONTRACT.md'),
  'utf8'
);

test('wallet schema remains an inert review-only SQL draft', () => {
  assert.match(sql, /^-- MEEi creator wallet \/ currency ledger proposal/m);
  assert.match(sql, /begin;[\s\S]*rollback;\s*$/i);
  assert.match(sql, /DESIGN DRAFT ONLY\. DO NOT APPLY TO PRODUCTION/i);
  assert.doesNotMatch(sql, /create or replace function public\.(post|transfer|gift|withdraw)/i);
  assert.doesNotMatch(sql, /grant\s+(insert|update|delete|all)\s+on/i);
});

test('currency and bucket boundaries keep Beans, Diamonds and SVIP Points separate', () => {
  assert.match(sql, /currency text not null check \(currency in \('BEANS','DIAMONDS','SVIP_POINTS'\)\)/);
  assert.match(sql, /bucket text not null check \(bucket in \('AVAILABLE','HELD','PENDING'\)\)/);
  assert.match(sql, /wallet_accounts_user_currency_bucket_uq/);
  assert.match(sql, /wallet_accounts_system_code_currency_bucket_uq/);
  assert.match(rpcDesign, /exactly one currency/i);
  assert.match(rpcDesign, /separately balanced per-currency transactions/i);
});

test('ledger transaction headers enforce idempotency and linked multi-currency event grouping', () => {
  assert.match(sql, /transaction_group_id uuid not null default gen_random_uuid\(\)/);
  assert.match(sql, /idempotency_key text not null/);
  assert.match(sql, /unique\(idempotency_key\)/);
  assert.match(sql, /unique\(source_event_type, source_event_id, currency\)/);
  assert.match(rpcDesign, /retry returns the already committed outcome/i);
});

test('journal is protected by RLS and immutable update/delete triggers', () => {
  for (const table of [
    'public.wallet_accounts',
    'public.wallet_transactions',
    'public.wallet_entries',
    'public.creator_withdrawal_requests',
  ]) {
    assert.match(sql, new RegExp('alter table ' + table.replaceAll('.', '\\.') + ' enable row level security', 'i'));
  }
  assert.match(sql, /create policy wallet_accounts_select_own[\s\S]*?auth\.uid\(\)/i);
  assert.match(sql, /create policy wallet_entries_select_own[\s\S]*?auth\.uid\(\)/i);
  assert.match(sql, /create policy creator_withdrawal_select_own[\s\S]*?auth\.uid\(\)/i);
  assert.match(sql, /create trigger wallet_transactions_immutable\s+before update or delete/i);
  assert.match(sql, /create trigger wallet_entries_immutable\s+before update or delete/i);
  assert.match(sql, /raise exception 'Wallet journal rows are immutable/i);
  assert.doesNotMatch(sql, /create policy wallet_transactions_select_own/i);
});

test('withdrawal status cannot claim PAID without settlement reference and completion time', () => {
  assert.match(sql, /status = 'PAID' and completed_at is not null and settlement_transaction_id is not null/i);
  assert.match(sql, /status <> 'PAID' and completed_at is null/i);
  assert.match(rpcDesign, /A withdrawal request is a workflow record, not a ledger debit and not proof of payment/i);
  assert.match(rpcDesign, /only after verified provider settlement evidence/i);
});

test('server posting design requires locking, balance checks, atomicity and compensation', () => {
  assert.match(rpcDesign, /Acquire row locks/i);
  assert.match(rpcDesign, /reject any debit that would make an available user account negative/i);
  assert.match(rpcDesign, /SUM\(wallet_entries\.amount_delta\) = 0/i);
  assert.match(rpcDesign, /atomically/i);
  assert.match(rpcDesign, /compensating transactions/i);
  assert.match(rpcDesign, /Do not expose a generic arbitrary-account posting RPC to authenticated clients/i);
});

test('gift contract rejects client-supplied financial truth and requires idempotent server posting', () => {
  assert.match(giftContract, /must not accept client-authoritative price/i);
  assert.match(giftContract, /idempotency key/i);
  assert.match(giftContract, /sender debit, any approved creator credit\\/system allocations, and the immutable gift event in one atomic transaction/i);
  assert.match(giftContract, /creator Beans credit formula/i);
  assert.match(giftContract, /Founder decisions required before implementation/i);
});

test('draft does not create a client-visible transaction-header read policy', () => {
  assert.match(sql, /No direct client SELECT policy on transaction headers/i);
  assert.match(sql, /explicit allowlist of sanitized fields/i);
  assert.match(rpcDesign, /Return an explicit allowlist of safe fields only/i);
});
