-- Transaction 1: add new enum values and commit immediately.
-- PostgreSQL does not allow new enum values to be used in the same transaction
-- they are created in (SQLSTATE 55P04), so we commit here before the constraint below.
begin;
alter type public.wallet_transfer_type add value if not exists 'funding';
alter type public.wallet_ledger_entry_type add value if not exists 'transfer_out';
alter type public.wallet_ledger_entry_type add value if not exists 'transfer_in';
commit;

-- Transaction 2: everything that references the new enum values.
begin;

alter table public.wallet_ledger
  drop constraint if exists wallet_ledger_reference_requirements_check;

alter table public.wallet_ledger
  add constraint wallet_ledger_reference_requirements_check
  check (
    (entry_type = 'topup' and payment_transaction_id is not null and transfer_id is null)
    or (entry_type in ('gift_sent', 'gift_received', 'transfer_out', 'transfer_in')
        and transfer_id is not null and payment_transaction_id is null)
    or (entry_type in ('order_reserve', 'order_capture', 'order_release', 'refund', 'vendor_earning', 'rider_earning')
        and order_id is not null and transfer_id is null)
    or (entry_type = 'adjustment' and transfer_id is null)
  );

create unique index if not exists uq_wallet_ledger_order_wallet_entry_type
on public.wallet_ledger (wallet_account_id, order_id, entry_type)
where order_id is not null
  and entry_type in ('order_reserve', 'order_release', 'order_capture');

create unique index if not exists uq_wallet_ledger_transfer_wallet_entry_type
on public.wallet_ledger (wallet_account_id, transfer_id, entry_type)
where transfer_id is not null
  and entry_type in ('transfer_out', 'transfer_in');

create or replace function public._wallet_apply_ledger_entry(
  p_wallet_account_id uuid,
  p_entry_type public.wallet_ledger_entry_type,
  p_amount_mc numeric(14,2),
  p_available_delta_mc numeric(14,2),
  p_reserved_delta_mc numeric(14,2),
  p_transfer_id uuid default null,
  p_order_id uuid default null,
  p_payment_transaction_id uuid default null,
  p_description text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
as $$
declare
  v_wallet public.wallet_accounts%rowtype;
  v_ledger_id uuid;
  v_new_available_balance_mc numeric(14,2);
  v_new_reserved_balance_mc numeric(14,2);
begin
  select *
  into v_wallet
  from public.wallet_accounts
  where id = p_wallet_account_id
  for update;

  if not found then
    raise exception 'wallet account not found: %', p_wallet_account_id;
  end if;

  v_new_available_balance_mc := v_wallet.available_balance_mc + p_available_delta_mc;
  v_new_reserved_balance_mc := v_wallet.reserved_balance_mc + p_reserved_delta_mc;

  if v_new_available_balance_mc < 0 then
    raise exception 'insufficient available balance for wallet %', p_wallet_account_id;
  end if;

  if v_new_reserved_balance_mc < 0 then
    raise exception 'insufficient reserved balance for wallet %', p_wallet_account_id;
  end if;

  insert into public.wallet_ledger (
    wallet_account_id,
    entry_type,
    transfer_id,
    order_id,
    payment_transaction_id,
    amount_mc,
    available_delta_mc,
    reserved_delta_mc,
    description,
    metadata
  )
  values (
    p_wallet_account_id,
    p_entry_type,
    p_transfer_id,
    p_order_id,
    p_payment_transaction_id,
    p_amount_mc,
    p_available_delta_mc,
    p_reserved_delta_mc,
    p_description,
    coalesce(p_metadata, '{}'::jsonb)
  )
  returning id into v_ledger_id;

  update public.wallet_accounts
  set
    available_balance_mc = v_new_available_balance_mc,
    reserved_balance_mc = v_new_reserved_balance_mc
  where id = p_wallet_account_id;

  return v_ledger_id;
end;
$$;

create or replace function public.topup_wallet_credits(
  p_payment_transaction_id uuid,
  p_description text default 'Wallet top-up',
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
as $$
declare
  v_payment public.payment_transactions%rowtype;
  v_ledger_id uuid;
begin
  select *
  into v_payment
  from public.payment_transactions
  where id = p_payment_transaction_id
  for update;

  if not found then
    raise exception 'payment transaction not found: %', p_payment_transaction_id;
  end if;

  if v_payment.status <> 'succeeded' then
    raise exception 'payment transaction % must already be succeeded before credits can be issued; current status is %',
      p_payment_transaction_id,
      v_payment.status;
  end if;

  if exists (
    select 1
    from public.wallet_ledger
    where payment_transaction_id = p_payment_transaction_id
      and entry_type = 'topup'
  ) then
    raise exception 'payment transaction % has already been credited', p_payment_transaction_id;
  end if;

  v_ledger_id := public._wallet_apply_ledger_entry(
    p_wallet_account_id => v_payment.wallet_account_id,
    p_entry_type => 'topup',
    p_amount_mc => v_payment.credits_issued_mc,
    p_available_delta_mc => v_payment.credits_issued_mc,
    p_reserved_delta_mc => 0,
    p_payment_transaction_id => v_payment.id,
    p_description => p_description,
    p_metadata => coalesce(p_metadata, '{}'::jsonb) || jsonb_build_object(
      'provider_type', v_payment.provider_type,
      'external_reference', v_payment.external_reference
    )
  );

  return jsonb_build_object(
    'payment_transaction_id', v_payment.id,
    'wallet_account_id', v_payment.wallet_account_id,
    'ledger_id', v_ledger_id,
    'credits_issued_mc', v_payment.credits_issued_mc
  );
end;
$$;

create or replace function public.transfer_wallet_credits(
  p_from_wallet_account_id uuid,
  p_to_wallet_account_id uuid,
  p_amount_mc numeric(14,2),
  p_transfer_type public.wallet_transfer_type default 'gift',
  p_initiated_by_profile_id uuid default null,
  p_note text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
as $$
declare
  v_first_wallet_id uuid;
  v_second_wallet_id uuid;
  v_locked_wallet_id uuid;
  v_transfer_id uuid;
  v_sender_entry_type public.wallet_ledger_entry_type;
  v_receiver_entry_type public.wallet_ledger_entry_type;
  v_sender_ledger_id uuid;
  v_receiver_ledger_id uuid;
begin
  if p_from_wallet_account_id = p_to_wallet_account_id then
    raise exception 'source and destination wallets must be different';
  end if;

  if p_amount_mc <= 0 then
    raise exception 'amount_mc must be greater than zero';
  end if;

  if p_transfer_type = 'gift' then
    v_sender_entry_type := 'gift_sent';
    v_receiver_entry_type := 'gift_received';
  else
    v_sender_entry_type := 'transfer_out';
    v_receiver_entry_type := 'transfer_in';
  end if;

  if p_from_wallet_account_id < p_to_wallet_account_id then
    v_first_wallet_id := p_from_wallet_account_id;
    v_second_wallet_id := p_to_wallet_account_id;
  else
    v_first_wallet_id := p_to_wallet_account_id;
    v_second_wallet_id := p_from_wallet_account_id;
  end if;

  select id
  into v_locked_wallet_id
  from public.wallet_accounts
  where id = v_first_wallet_id
  for update;

  if not found then
    raise exception 'wallet account not found: %', v_first_wallet_id;
  end if;

  select id
  into v_locked_wallet_id
  from public.wallet_accounts
  where id = v_second_wallet_id
  for update;

  if not found then
    raise exception 'wallet account not found: %', v_second_wallet_id;
  end if;

  insert into public.wallet_transfers (
    transfer_type,
    status,
    from_wallet_account_id,
    to_wallet_account_id,
    initiated_by_profile_id,
    amount_mc,
    note
  )
  values (
    p_transfer_type,
    'pending',
    p_from_wallet_account_id,
    p_to_wallet_account_id,
    p_initiated_by_profile_id,
    p_amount_mc,
    p_note
  )
  returning id into v_transfer_id;

  v_sender_ledger_id := public._wallet_apply_ledger_entry(
    p_wallet_account_id => p_from_wallet_account_id,
    p_entry_type => v_sender_entry_type,
    p_amount_mc => p_amount_mc,
    p_available_delta_mc => -p_amount_mc,
    p_reserved_delta_mc => 0,
    p_transfer_id => v_transfer_id,
    p_description => coalesce(p_note, 'Internal wallet transfer sent'),
    p_metadata => coalesce(p_metadata, '{}'::jsonb)
  );

  v_receiver_ledger_id := public._wallet_apply_ledger_entry(
    p_wallet_account_id => p_to_wallet_account_id,
    p_entry_type => v_receiver_entry_type,
    p_amount_mc => p_amount_mc,
    p_available_delta_mc => p_amount_mc,
    p_reserved_delta_mc => 0,
    p_transfer_id => v_transfer_id,
    p_description => coalesce(p_note, 'Internal wallet transfer received'),
    p_metadata => coalesce(p_metadata, '{}'::jsonb)
  );

  update public.wallet_transfers
  set
    status = 'completed',
    completed_at = timezone('utc', now())
  where id = v_transfer_id;

  return jsonb_build_object(
    'transfer_id', v_transfer_id,
    'sender_ledger_id', v_sender_ledger_id,
    'receiver_ledger_id', v_receiver_ledger_id,
    'amount_mc', p_amount_mc,
    'transfer_type', p_transfer_type
  );
end;
$$;

create or replace function public.reserve_order_credits(
  p_wallet_account_id uuid,
  p_order_id uuid,
  p_amount_mc numeric(14,2),
  p_description text default 'Order credits reserved',
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
as $$
declare
  v_wallet public.wallet_accounts%rowtype;
  v_ledger_id uuid;
begin
  if p_amount_mc <= 0 then
    raise exception 'amount_mc must be greater than zero';
  end if;

  select *
  into v_wallet
  from public.wallet_accounts
  where id = p_wallet_account_id
  for update;

  if not found then
    raise exception 'wallet account not found: %', p_wallet_account_id;
  end if;

  if exists (
    select 1
    from public.wallet_ledger
    where wallet_account_id = p_wallet_account_id
      and order_id = p_order_id
      and entry_type = 'order_reserve'
  ) then
    raise exception 'order % already has reserved credits for wallet %', p_order_id, p_wallet_account_id;
  end if;

  v_ledger_id := public._wallet_apply_ledger_entry(
    p_wallet_account_id => p_wallet_account_id,
    p_entry_type => 'order_reserve',
    p_amount_mc => p_amount_mc,
    p_available_delta_mc => -p_amount_mc,
    p_reserved_delta_mc => p_amount_mc,
    p_order_id => p_order_id,
    p_description => p_description,
    p_metadata => coalesce(p_metadata, '{}'::jsonb)
  );

  return jsonb_build_object(
    'wallet_account_id', p_wallet_account_id,
    'order_id', p_order_id,
    'ledger_id', v_ledger_id,
    'amount_mc', p_amount_mc
  );
end;
$$;

create or replace function public.release_order_credits(
  p_wallet_account_id uuid,
  p_order_id uuid,
  p_amount_mc numeric(14,2),
  p_description text default 'Order credits released',
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
as $$
declare
  v_wallet public.wallet_accounts%rowtype;
  v_reserved_amount_mc numeric(14,2);
  v_ledger_id uuid;
begin
  if p_amount_mc <= 0 then
    raise exception 'amount_mc must be greater than zero';
  end if;

  select *
  into v_wallet
  from public.wallet_accounts
  where id = p_wallet_account_id
  for update;

  if not found then
    raise exception 'wallet account not found: %', p_wallet_account_id;
  end if;

  select amount_mc
  into v_reserved_amount_mc
  from public.wallet_ledger
  where wallet_account_id = p_wallet_account_id
    and order_id = p_order_id
    and entry_type = 'order_reserve';

  if v_reserved_amount_mc is null then
    raise exception 'order % has no reserved credits for wallet %', p_order_id, p_wallet_account_id;
  end if;

  if v_reserved_amount_mc <> p_amount_mc then
    raise exception 'release amount_mc % does not match reserved amount_mc % for order %', p_amount_mc, v_reserved_amount_mc, p_order_id;
  end if;

  if exists (
    select 1
    from public.wallet_ledger
    where wallet_account_id = p_wallet_account_id
      and order_id = p_order_id
      and entry_type in ('order_release', 'order_capture')
  ) then
    raise exception 'order % has already been released or captured for wallet %', p_order_id, p_wallet_account_id;
  end if;

  v_ledger_id := public._wallet_apply_ledger_entry(
    p_wallet_account_id => p_wallet_account_id,
    p_entry_type => 'order_release',
    p_amount_mc => p_amount_mc,
    p_available_delta_mc => p_amount_mc,
    p_reserved_delta_mc => -p_amount_mc,
    p_order_id => p_order_id,
    p_description => p_description,
    p_metadata => coalesce(p_metadata, '{}'::jsonb)
  );

  return jsonb_build_object(
    'wallet_account_id', p_wallet_account_id,
    'order_id', p_order_id,
    'ledger_id', v_ledger_id,
    'amount_mc', p_amount_mc
  );
end;
$$;

create or replace function public.capture_order_credits(
  p_wallet_account_id uuid,
  p_order_id uuid,
  p_amount_mc numeric(14,2),
  p_description text default 'Order credits captured',
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
as $$
declare
  v_wallet public.wallet_accounts%rowtype;
  v_reserved_amount_mc numeric(14,2);
  v_ledger_id uuid;
begin
  if p_amount_mc <= 0 then
    raise exception 'amount_mc must be greater than zero';
  end if;

  select *
  into v_wallet
  from public.wallet_accounts
  where id = p_wallet_account_id
  for update;

  if not found then
    raise exception 'wallet account not found: %', p_wallet_account_id;
  end if;

  select amount_mc
  into v_reserved_amount_mc
  from public.wallet_ledger
  where wallet_account_id = p_wallet_account_id
    and order_id = p_order_id
    and entry_type = 'order_reserve';

  if v_reserved_amount_mc is null then
    raise exception 'order % has no reserved credits for wallet %', p_order_id, p_wallet_account_id;
  end if;

  if v_reserved_amount_mc <> p_amount_mc then
    raise exception 'capture amount_mc % does not match reserved amount_mc % for order %', p_amount_mc, v_reserved_amount_mc, p_order_id;
  end if;

  if exists (
    select 1
    from public.wallet_ledger
    where wallet_account_id = p_wallet_account_id
      and order_id = p_order_id
      and entry_type in ('order_release', 'order_capture')
  ) then
    raise exception 'order % has already been released or captured for wallet %', p_order_id, p_wallet_account_id;
  end if;

  v_ledger_id := public._wallet_apply_ledger_entry(
    p_wallet_account_id => p_wallet_account_id,
    p_entry_type => 'order_capture',
    p_amount_mc => p_amount_mc,
    p_available_delta_mc => 0,
    p_reserved_delta_mc => -p_amount_mc,
    p_order_id => p_order_id,
    p_description => p_description,
    p_metadata => coalesce(p_metadata, '{}'::jsonb)
  );

  return jsonb_build_object(
    'wallet_account_id', p_wallet_account_id,
    'order_id', p_order_id,
    'ledger_id', v_ledger_id,
    'amount_mc', p_amount_mc
  );
end;
$$;

commit;
