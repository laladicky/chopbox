begin;

create or replace function public.requesting_profile_id()
returns uuid
language sql
stable
as $$
  select auth.uid()
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
  )
$$;

create or replace function public.can_access_wallet_account(
  p_wallet_account_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_admin()
    or exists (
      select 1
      from public.wallet_accounts wa
      where wa.id = p_wallet_account_id
        and wa.profile_id = auth.uid()
    )
$$;

create or replace function public.can_access_order(
  p_order_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_admin()
    or exists (
      select 1
      from public.orders o
      where o.id = p_order_id
        and (
          o.student_profile_id = auth.uid()
          or o.vendor_profile_id = auth.uid()
          or o.rider_profile_id = auth.uid()
        )
    )
$$;

create or replace function public.can_access_payout_request(
  p_payout_request_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_admin()
    or exists (
      select 1
      from public.payout_requests pr
      where pr.id = p_payout_request_id
        and pr.beneficiary_profile_id = auth.uid()
    )
$$;

alter table public.profiles enable row level security;
alter table public.wallet_accounts enable row level security;
alter table public.wallet_ledger enable row level security;
alter table public.payment_transactions enable row level security;
alter table public.wallet_transfers enable row level security;
alter table public.orders enable row level security;
alter table public.order_events enable row level security;
alter table public.vendor_earnings enable row level security;
alter table public.rider_earnings enable row level security;
alter table public.payout_requests enable row level security;
alter table public.payout_request_items enable row level security;

alter table public.profiles force row level security;
alter table public.wallet_accounts force row level security;
alter table public.wallet_ledger force row level security;
alter table public.payment_transactions force row level security;
alter table public.wallet_transfers force row level security;
alter table public.orders force row level security;
alter table public.order_events force row level security;
alter table public.vendor_earnings force row level security;
alter table public.rider_earnings force row level security;
alter table public.payout_requests force row level security;
alter table public.payout_request_items force row level security;

drop policy if exists profiles_select_own_or_admin on public.profiles;
create policy profiles_select_own_or_admin
on public.profiles
for select
using (
  id = auth.uid()
  or public.is_admin()
);

drop policy if exists wallet_accounts_select_own_or_admin on public.wallet_accounts;
create policy wallet_accounts_select_own_or_admin
on public.wallet_accounts
for select
using (
  profile_id = auth.uid()
  or public.is_admin()
);

drop policy if exists wallet_ledger_select_own_wallet_or_admin on public.wallet_ledger;
create policy wallet_ledger_select_own_wallet_or_admin
on public.wallet_ledger
for select
using (
  public.can_access_wallet_account(wallet_account_id)
);

drop policy if exists payment_transactions_select_own_or_admin on public.payment_transactions;
create policy payment_transactions_select_own_or_admin
on public.payment_transactions
for select
using (
  profile_id = auth.uid()
  or public.is_admin()
);

drop policy if exists wallet_transfers_select_related_wallet_or_admin on public.wallet_transfers;
create policy wallet_transfers_select_related_wallet_or_admin
on public.wallet_transfers
for select
using (
  public.can_access_wallet_account(from_wallet_account_id)
  or public.can_access_wallet_account(to_wallet_account_id)
);

drop policy if exists orders_select_participant_or_admin on public.orders;
create policy orders_select_participant_or_admin
on public.orders
for select
using (
  student_profile_id = auth.uid()
  or vendor_profile_id = auth.uid()
  or rider_profile_id = auth.uid()
  or public.is_admin()
);

drop policy if exists order_events_select_related_order_or_admin on public.order_events;
create policy order_events_select_related_order_or_admin
on public.order_events
for select
using (
  public.can_access_order(order_id)
);

drop policy if exists vendor_earnings_select_own_or_admin on public.vendor_earnings;
create policy vendor_earnings_select_own_or_admin
on public.vendor_earnings
for select
using (
  vendor_profile_id = auth.uid()
  or public.is_admin()
);

drop policy if exists rider_earnings_select_own_or_admin on public.rider_earnings;
create policy rider_earnings_select_own_or_admin
on public.rider_earnings
for select
using (
  rider_profile_id = auth.uid()
  or public.is_admin()
);

drop policy if exists payout_requests_select_beneficiary_or_admin on public.payout_requests;
create policy payout_requests_select_beneficiary_or_admin
on public.payout_requests
for select
using (
  beneficiary_profile_id = auth.uid()
  or public.is_admin()
);

drop policy if exists payout_request_items_select_related_request_or_admin on public.payout_request_items;
create policy payout_request_items_select_related_request_or_admin
on public.payout_request_items
for select
using (
  public.can_access_payout_request(payout_request_id)
);

commit;
