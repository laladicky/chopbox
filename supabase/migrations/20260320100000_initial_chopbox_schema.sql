begin;

create extension if not exists pgcrypto;

create type public.profile_role as enum (
  'student',
  'vendor',
  'rider',
  'admin'
);

create type public.order_status as enum (
  'pending',
  'accepted',
  'preparing',
  'ready_for_pickup',
  'picked_up',
  'delivered',
  'cancelled',
  'rejected',
  'refunded'
);

create type public.order_event_type as enum (
  'created',
  'accepted',
  'rejected',
  'ready',
  'picked_up',
  'delivered',
  'cancelled',
  'refunded',
  'status_changed',
  'note_added'
);

create type public.wallet_transfer_type as enum (
  'gift'
);

create type public.wallet_transfer_status as enum (
  'pending',
  'completed',
  'cancelled'
);

create type public.wallet_ledger_entry_type as enum (
  'topup',
  'gift_sent',
  'gift_received',
  'order_reserve',
  'order_capture',
  'order_release',
  'refund',
  'vendor_earning',
  'rider_earning',
  'adjustment'
);

create type public.payment_transaction_status as enum (
  'pending',
  'succeeded',
  'failed',
  'reversed'
);

create type public.payment_provider_type as enum (
  'momo',
  'bank',
  'other'
);

create type public.settlement_status as enum (
  'pending',
  'available',
  'settled',
  'reversed'
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.profile_role not null,
  full_name text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.wallet_accounts (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  available_balance_mc numeric(14,2) not null default 0,
  reserved_balance_mc numeric(14,2) not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint wallet_accounts_available_balance_mc_nonnegative
    check (available_balance_mc >= 0),
  constraint wallet_accounts_reserved_balance_mc_nonnegative
    check (reserved_balance_mc >= 0)
);

alter table public.wallet_accounts
  add constraint wallet_accounts_id_profile_id_unique unique (id, profile_id);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.profiles (id) on delete restrict,
  vendor_profile_id uuid not null references public.profiles (id) on delete restrict,
  rider_profile_id uuid references public.profiles (id) on delete restrict,
  status public.order_status not null default 'pending',
  subtotal_mc numeric(14,2) not null,
  delivery_fee_mc numeric(14,2) not null default 0,
  total_amount_mc numeric(14,2) not null,
  placed_at timestamptz not null default timezone('utc', now()),
  accepted_at timestamptz,
  ready_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  rejected_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint orders_subtotal_mc_nonnegative
    check (subtotal_mc >= 0),
  constraint orders_delivery_fee_mc_nonnegative
    check (delivery_fee_mc >= 0),
  constraint orders_total_amount_mc_nonnegative
    check (total_amount_mc >= 0),
  constraint orders_total_amount_mc_matches_components
    check (total_amount_mc = subtotal_mc + delivery_fee_mc)
);

create table public.wallet_transfers (
  id uuid primary key default gen_random_uuid(),
  transfer_type public.wallet_transfer_type not null default 'gift',
  status public.wallet_transfer_status not null default 'pending',
  from_wallet_account_id uuid not null references public.wallet_accounts (id) on delete restrict,
  to_wallet_account_id uuid not null references public.wallet_accounts (id) on delete restrict,
  initiated_by_profile_id uuid references public.profiles (id) on delete set null,
  amount_mc numeric(14,2) not null,
  note text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  completed_at timestamptz,
  cancelled_at timestamptz,
  constraint wallet_transfers_amount_mc_positive
    check (amount_mc > 0),
  constraint wallet_transfers_distinct_wallet_accounts
    check (from_wallet_account_id <> to_wallet_account_id),
  constraint wallet_transfers_status_timestamps_check
    check (
      (status = 'pending' and completed_at is null and cancelled_at is null)
      or (status = 'completed' and completed_at is not null and cancelled_at is null)
      or (status = 'cancelled' and cancelled_at is not null and completed_at is null)
    )
);

create table public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete restrict,
  wallet_account_id uuid not null,
  provider_type public.payment_provider_type not null,
  external_reference text not null,
  gross_amount_ghs integer not null,
  credits_issued_mc numeric(14,2) not null,
  status public.payment_transaction_status not null default 'pending',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  completed_at timestamptz,
  reversed_at timestamptz,
  constraint payment_transactions_gross_amount_ghs_positive
    check (gross_amount_ghs > 0),
  constraint payment_transactions_credits_issued_mc_positive
    check (credits_issued_mc > 0),
  constraint payment_transactions_wallet_account_fk
    foreign key (wallet_account_id, profile_id)
    references public.wallet_accounts (id, profile_id)
    on delete restrict,
  constraint payment_transactions_status_timestamps_check
    check (
      (status = 'pending' and completed_at is null and reversed_at is null)
      or (status = 'succeeded' and completed_at is not null and reversed_at is null)
      or (status = 'failed' and completed_at is null and reversed_at is null)
      or (status = 'reversed' and completed_at is not null and reversed_at is not null)
    )
);

create table public.wallet_ledger (
  id uuid primary key default gen_random_uuid(),
  wallet_account_id uuid not null references public.wallet_accounts (id) on delete restrict,
  entry_type public.wallet_ledger_entry_type not null,
  transfer_id uuid references public.wallet_transfers (id) on delete set null,
  order_id uuid references public.orders (id) on delete set null,
  payment_transaction_id uuid references public.payment_transactions (id) on delete set null,
  amount_mc numeric(14,2) not null,
  available_delta_mc numeric(14,2) not null default 0,
  reserved_delta_mc numeric(14,2) not null default 0,
  description text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  constraint wallet_ledger_amount_mc_positive
    check (amount_mc > 0),
  constraint wallet_ledger_non_zero_delta
    check (available_delta_mc <> 0 or reserved_delta_mc <> 0),
  constraint wallet_ledger_amount_mc_matches_delta
    check (
      greatest(abs(available_delta_mc), abs(reserved_delta_mc)) = amount_mc
    ),
  constraint wallet_ledger_reference_requirements_check
    check (
      (entry_type = 'topup' and payment_transaction_id is not null and transfer_id is null)
      or (entry_type in ('gift_sent', 'gift_received') and transfer_id is not null and payment_transaction_id is null)
      or (entry_type in ('order_reserve', 'order_capture', 'order_release', 'refund', 'vendor_earning', 'rider_earning')
          and order_id is not null and transfer_id is null)
      or (entry_type = 'adjustment' and transfer_id is null)
    )
);

comment on table public.wallet_ledger is
'Append-only wallet ledger. Treat this as the source of truth for Meal Credit movement; cached balances live in wallet_accounts.';

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  event_type public.order_event_type not null,
  actor_profile_id uuid references public.profiles (id) on delete set null,
  actor_role public.profile_role,
  from_status public.order_status,
  to_status public.order_status,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create table public.vendor_earnings (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id) on delete cascade,
  vendor_profile_id uuid not null references public.profiles (id) on delete restrict,
  gross_amount_mc numeric(14,2) not null,
  commission_mc numeric(14,2) not null default 0,
  net_amount_mc numeric(14,2) not null,
  settlement_status public.settlement_status not null default 'pending',
  available_at timestamptz,
  settled_at timestamptz,
  reversed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint vendor_earnings_gross_amount_mc_nonnegative
    check (gross_amount_mc >= 0),
  constraint vendor_earnings_commission_mc_nonnegative
    check (commission_mc >= 0),
  constraint vendor_earnings_net_amount_mc_nonnegative
    check (net_amount_mc >= 0),
  constraint vendor_earnings_net_amount_mc_matches_components
    check (net_amount_mc = gross_amount_mc - commission_mc)
);

create table public.rider_earnings (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id) on delete cascade,
  rider_profile_id uuid not null references public.profiles (id) on delete restrict,
  gross_amount_mc numeric(14,2) not null,
  commission_mc numeric(14,2) not null default 0,
  net_amount_mc numeric(14,2) not null,
  settlement_status public.settlement_status not null default 'pending',
  available_at timestamptz,
  settled_at timestamptz,
  reversed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint rider_earnings_gross_amount_mc_nonnegative
    check (gross_amount_mc >= 0),
  constraint rider_earnings_commission_mc_nonnegative
    check (commission_mc >= 0),
  constraint rider_earnings_net_amount_mc_nonnegative
    check (net_amount_mc >= 0),
  constraint rider_earnings_net_amount_mc_matches_components
    check (net_amount_mc = gross_amount_mc - commission_mc)
);

create index idx_wallet_ledger_wallet_account_id_created_at on public.wallet_ledger (wallet_account_id, created_at);
create index idx_wallet_ledger_order_id_entry_type on public.wallet_ledger (order_id, entry_type);

create unique index uq_payment_transactions_provider_type_external_reference
on public.payment_transactions (provider_type, external_reference);

create unique index uq_wallet_ledger_topup_payment_transaction_id
on public.wallet_ledger (payment_transaction_id)
where entry_type = 'topup' and payment_transaction_id is not null;

create index idx_orders_student_profile_id_placed_at
on public.orders (student_profile_id, placed_at desc);

create index idx_orders_vendor_profile_id_status_placed_at
on public.orders (vendor_profile_id, status, placed_at desc);

create index idx_orders_rider_profile_id_status_placed_at
on public.orders (rider_profile_id, status, placed_at desc);

create index idx_order_events_order_id_created_at on public.order_events (order_id, created_at);

create index idx_vendor_earnings_vendor_profile_id_settlement_status
on public.vendor_earnings (vendor_profile_id, settlement_status);

create index idx_rider_earnings_rider_profile_id_settlement_status
on public.rider_earnings (rider_profile_id, settlement_status);

create index idx_wallet_transfers_from_wallet_account_id_created_at
on public.wallet_transfers (from_wallet_account_id, created_at desc);

create index idx_wallet_transfers_to_wallet_account_id_created_at
on public.wallet_transfers (to_wallet_account_id, created_at desc);

create trigger set_profiles_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

create trigger set_wallet_accounts_updated_at
before update on public.wallet_accounts
for each row
execute function public.set_updated_at();

create trigger set_orders_updated_at
before update on public.orders
for each row
execute function public.set_updated_at();

create trigger set_wallet_transfers_updated_at
before update on public.wallet_transfers
for each row
execute function public.set_updated_at();

create trigger set_payment_transactions_updated_at
before update on public.payment_transactions
for each row
execute function public.set_updated_at();

create trigger set_vendor_earnings_updated_at
before update on public.vendor_earnings
for each row
execute function public.set_updated_at();

create trigger set_rider_earnings_updated_at
before update on public.rider_earnings
for each row
execute function public.set_updated_at();

commit;
