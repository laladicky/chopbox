begin;

alter table public.orders
  add column if not exists gross_order_amount numeric(14,2),
  add column if not exists platform_fee_amount numeric(14,2),
  add column if not exists vendor_net_amount numeric(14,2),
  add column if not exists platform_fee_rate numeric(5,4) not null default 0.05,
  add column if not exists rider_earning_amount numeric(14,2),
  add column if not exists rider_earning_currency text not null default 'GHS',
  add column if not exists rider_earning_status text not null default 'pending',
  add column if not exists rider_earned_at timestamptz,
  add column if not exists settlement_locked boolean not null default false;

alter table public.orders
  drop constraint if exists orders_gross_order_amount_nonnegative,
  drop constraint if exists orders_platform_fee_amount_nonnegative,
  drop constraint if exists orders_vendor_net_amount_nonnegative,
  drop constraint if exists orders_platform_fee_rate_valid,
  drop constraint if exists orders_rider_earning_amount_nonnegative,
  drop constraint if exists orders_rider_earning_currency_ghs_only,
  drop constraint if exists orders_rider_earning_status_valid,
  drop constraint if exists orders_vendor_net_amount_matches_components,
  drop constraint if exists orders_platform_fee_amount_matches_rate,
  drop constraint if exists orders_settlement_locked_requires_values;

alter table public.orders
  add constraint orders_gross_order_amount_nonnegative
    check (gross_order_amount is null or gross_order_amount >= 0),
  add constraint orders_platform_fee_amount_nonnegative
    check (platform_fee_amount is null or platform_fee_amount >= 0),
  add constraint orders_vendor_net_amount_nonnegative
    check (vendor_net_amount is null or vendor_net_amount >= 0),
  add constraint orders_platform_fee_rate_valid
    check (platform_fee_rate >= 0 and platform_fee_rate <= 1),
  add constraint orders_rider_earning_amount_nonnegative
    check (rider_earning_amount is null or rider_earning_amount >= 0),
  add constraint orders_rider_earning_currency_ghs_only
    check (rider_earning_currency = 'GHS'),
  add constraint orders_rider_earning_status_valid
    check (rider_earning_status in ('pending', 'available', 'paid_out')),
  add constraint orders_vendor_net_amount_matches_components
    check (
      gross_order_amount is null
      or platform_fee_amount is null
      or vendor_net_amount is null
      or vendor_net_amount = round(gross_order_amount - platform_fee_amount, 2)
    ),
  add constraint orders_platform_fee_amount_matches_rate
    check (
      gross_order_amount is null
      or platform_fee_amount is null
      or platform_fee_amount = round(gross_order_amount * platform_fee_rate, 2)
    ),
  add constraint orders_settlement_locked_requires_values
    check (
      not settlement_locked
      or (
        gross_order_amount is not null
        and platform_fee_amount is not null
        and vendor_net_amount is not null
        and rider_earning_amount is not null
      )
    );

update public.orders
set
  platform_fee_rate = coalesce(platform_fee_rate, 0.05),
  gross_order_amount = round(total_amount_mc, 2),
  platform_fee_amount = round(round(total_amount_mc, 2) * coalesce(platform_fee_rate, 0.05), 2),
  vendor_net_amount = round(
    round(total_amount_mc, 2) - round(round(total_amount_mc, 2) * coalesce(platform_fee_rate, 0.05), 2),
    2
  ),
  rider_earning_amount = round(delivery_fee_mc, 2),
  rider_earning_currency = 'GHS',
  settlement_locked = case
    when status in ('cancelled', 'rejected', 'refunded', 'delivery_failed') then settlement_locked
    else true
  end
where total_amount_mc is not null
  and delivery_fee_mc is not null;

update public.orders o
set
  rider_earning_status = case re.settlement_status
    when 'settled' then 'paid_out'
    when 'available' then 'available'
    else 'pending'
  end,
  rider_earned_at = case
    when re.settlement_status in ('available', 'settled') then coalesce(re.available_at, o.delivered_at, o.rider_earned_at)
    else o.rider_earned_at
  end
from public.rider_earnings re
where re.order_id = o.id;

create or replace function public._block_direct_order_status_update()
returns trigger
language plpgsql
as $$
declare
  v_context text;
begin
  v_context := current_setting('chopbox.order_transition_context', true);

  if (
    new.status is distinct from old.status
    or new.rider_profile_id is distinct from old.rider_profile_id
    or new.placed_at is distinct from old.placed_at
    or new.accepted_at is distinct from old.accepted_at
    or new.ready_at is distinct from old.ready_at
    or new.picked_up_at is distinct from old.picked_up_at
    or new.delivered_at is distinct from old.delivered_at
    or new.cancelled_at is distinct from old.cancelled_at
    or new.rejected_at is distinct from old.rejected_at
    or new.delivery_pin_hash is distinct from old.delivery_pin_hash
    or new.delivery_pin_plaintext is distinct from old.delivery_pin_plaintext
    or new.delivery_pin_expires_at is distinct from old.delivery_pin_expires_at
    or new.delivery_pin_used_at is distinct from old.delivery_pin_used_at
    or new.gross_order_amount is distinct from old.gross_order_amount
    or new.platform_fee_amount is distinct from old.platform_fee_amount
    or new.vendor_net_amount is distinct from old.vendor_net_amount
    or new.platform_fee_rate is distinct from old.platform_fee_rate
    or new.rider_earning_amount is distinct from old.rider_earning_amount
    or new.rider_earning_currency is distinct from old.rider_earning_currency
    or new.rider_earning_status is distinct from old.rider_earning_status
    or new.rider_earned_at is distinct from old.rider_earned_at
    or new.settlement_locked is distinct from old.settlement_locked
  ) and v_context not in (
    'transition_order_status',
    'assign_rider_to_order',
    'confirm_order_delivery_with_pin',
    'claim_order_as_rider',
    'initialize_order_settlement',
    'mark_order_earnings_available',
    'admin_mark_payout_paid'
  ) then
    raise exception 'order status, rider assignment, delivery confirmation, and settlement fields must be changed through backend handlers';
  end if;

  return new;
end;
$$;

create or replace function public._create_order_earnings(
  p_order_id uuid
)
returns void
language plpgsql
as $$
declare
  v_order public.orders%rowtype;
begin
  select *
  into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'order not found: %', p_order_id;
  end if;

  if v_order.status <> 'delivered' then
    raise exception 'earnings can only be created for delivered orders; order % is currently %', p_order_id, v_order.status;
  end if;

  if not v_order.settlement_locked then
    raise exception 'settlement must be initialized before earnings can be created for order %', p_order_id;
  end if;

  if v_order.gross_order_amount is null
    or v_order.platform_fee_amount is null
    or v_order.vendor_net_amount is null then
    raise exception 'settlement values are incomplete for order %', p_order_id;
  end if;

  insert into public.vendor_earnings (
    order_id,
    vendor_profile_id,
    gross_amount_mc,
    commission_mc,
    net_amount_mc,
    settlement_status,
    available_at
  )
  values (
    v_order.id,
    v_order.vendor_profile_id,
    v_order.gross_order_amount,
    v_order.platform_fee_amount,
    v_order.vendor_net_amount,
    'pending',
    null
  )
  on conflict (order_id) do nothing;

  if v_order.rider_profile_id is not null then
    if v_order.rider_earning_amount is null then
      raise exception 'rider earning amount must be initialized before delivery for order %', p_order_id;
    end if;

    insert into public.rider_earnings (
      order_id,
      rider_profile_id,
      gross_amount_mc,
      commission_mc,
      net_amount_mc,
      settlement_status,
      available_at,
      settled_at
    )
    values (
      v_order.id,
      v_order.rider_profile_id,
      v_order.rider_earning_amount,
      0,
      v_order.rider_earning_amount,
      case v_order.rider_earning_status
        when 'paid_out' then 'settled'
        when 'available' then 'available'
        else 'pending'
      end,
      case
        when v_order.rider_earning_status in ('available', 'paid_out') then v_order.rider_earned_at
        else null
      end,
      case
        when v_order.rider_earning_status = 'paid_out' then coalesce(v_order.rider_earned_at, timezone('utc', now()))
        else null
      end
    )
    on conflict (order_id) do nothing;
  end if;
end;
$$;

create or replace function public.initialize_order_settlement(
  p_order_id uuid,
  p_actor_profile_id uuid
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_order public.orders%rowtype;
  v_gross numeric(14,2);
  v_fee_rate numeric(5,4);
  v_platform_fee numeric(14,2);
  v_vendor_net numeric(14,2);
  v_rider_earning numeric(14,2);
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  select *
  into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'order not found: %', p_order_id;
  end if;

  if v_actor.role not in ('vendor', 'admin') then
    raise exception 'only the vendor or admin can initialize settlement for order %', p_order_id;
  end if;

  if v_actor.role = 'vendor' and v_order.vendor_profile_id is distinct from p_actor_profile_id then
    raise exception 'only the vendor for order % can initialize its settlement', p_order_id;
  end if;

  if v_order.settlement_locked then
    raise exception 'settlement is already locked for order %', p_order_id;
  end if;

  if v_order.status in ('cancelled', 'rejected', 'refunded', 'delivery_failed') then
    raise exception 'settlement cannot be initialized for order % while status is %', p_order_id, v_order.status;
  end if;

  if v_order.total_amount_mc is null or v_order.total_amount_mc < 0 then
    raise exception 'order % has an invalid gross amount', p_order_id;
  end if;

  if v_order.delivery_fee_mc is null or v_order.delivery_fee_mc < 0 then
    raise exception 'order % has an invalid rider earning amount', p_order_id;
  end if;

  v_gross := round(v_order.total_amount_mc, 2);
  v_fee_rate := coalesce(v_order.platform_fee_rate, 0.05);

  if v_fee_rate < 0 or v_fee_rate > 1 then
    raise exception 'order % has an invalid platform fee rate', p_order_id;
  end if;

  v_platform_fee := round(v_gross * v_fee_rate, 2);
  v_vendor_net := round(v_gross - v_platform_fee, 2);
  v_rider_earning := round(v_order.delivery_fee_mc, 2);

  perform set_config('chopbox.order_transition_context', 'initialize_order_settlement', true);

  update public.orders
  set
    gross_order_amount = v_gross,
    platform_fee_amount = v_platform_fee,
    vendor_net_amount = v_vendor_net,
    platform_fee_rate = v_fee_rate,
    rider_earning_amount = v_rider_earning,
    rider_earning_currency = 'GHS',
    rider_earning_status = case
      when rider_earning_status in ('available', 'paid_out') then rider_earning_status
      else 'pending'
    end,
    settlement_locked = true
  where id = p_order_id;

  return jsonb_build_object(
    'order_id', p_order_id,
    'gross_order_amount', v_gross,
    'platform_fee_amount', v_platform_fee,
    'vendor_net_amount', v_vendor_net,
    'platform_fee_rate', v_fee_rate,
    'rider_earning_amount', v_rider_earning,
    'rider_earning_currency', 'GHS',
    'rider_earning_status', case
      when v_order.rider_earning_status in ('available', 'paid_out') then v_order.rider_earning_status
      else 'pending'
    end,
    'settlement_locked', true
  );
end;
$$;

create or replace function public.mark_order_earnings_available(
  p_order_id uuid,
  p_actor_profile_id uuid
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_order public.orders%rowtype;
  v_vendor_updated integer := 0;
  v_rider_updated integer := 0;
  v_order_rider_updated integer := 0;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can mark earnings available for order %', p_order_id;
  end if;

  select *
  into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'order not found: %', p_order_id;
  end if;

  if v_order.status <> 'delivered' then
    raise exception 'earnings can only be marked available for delivered orders; order % is currently %', p_order_id, v_order.status;
  end if;

  update public.vendor_earnings
  set
    settlement_status = 'available',
    available_at = coalesce(available_at, timezone('utc', now()))
  where order_id = p_order_id
    and settlement_status = 'pending';

  get diagnostics v_vendor_updated = row_count;

  update public.rider_earnings
  set
    settlement_status = 'available',
    available_at = coalesce(available_at, timezone('utc', now()))
  where order_id = p_order_id
    and settlement_status = 'pending';

  get diagnostics v_rider_updated = row_count;

  if v_order.rider_earning_status = 'pending' then
    perform set_config('chopbox.order_transition_context', 'mark_order_earnings_available', true);

    update public.orders
    set
      rider_earning_status = 'available',
      rider_earned_at = coalesce(rider_earned_at, timezone('utc', now()))
    where id = p_order_id
      and rider_earning_status = 'pending';

    get diagnostics v_order_rider_updated = row_count;
  end if;

  if v_rider_updated > 0 and v_order.rider_profile_id is not null then
    perform public.create_notification(
      p_profile_id => v_order.rider_profile_id,
      p_title => 'Earnings available',
      p_body => format(
        'Your earnings for order %s are now available for payout requests.',
        public.short_order_code(v_order.id)
      ),
      p_category => 'earnings',
      p_order_id => v_order.id
    );
  end if;

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'earnings_marked_available',
    p_target_table => 'orders',
    p_target_id => p_order_id,
    p_order_id => p_order_id,
    p_metadata => jsonb_build_object(
      'order_status', v_order.status,
      'vendor_profile_id', v_order.vendor_profile_id,
      'rider_profile_id', v_order.rider_profile_id,
      'vendor_earnings_marked_available', v_vendor_updated,
      'rider_earnings_marked_available', v_rider_updated,
      'order_rider_status_updated', v_order_rider_updated
    )
  );

  return jsonb_build_object(
    'order_id', p_order_id,
    'vendor_earnings_marked_available', v_vendor_updated,
    'rider_earnings_marked_available', v_rider_updated,
    'order_rider_status_updated', v_order_rider_updated
  );
end;
$$;

create or replace function public.confirm_order_delivery_with_pin(
  p_order_id uuid,
  p_actor_profile_id uuid,
  p_delivery_pin text,
  p_note text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
as $$
declare
  v_order public.orders%rowtype;
  v_actor public.profiles%rowtype;
  v_student_wallet_account_id uuid;
  v_reserved_amount_mc numeric(14,2);
  v_rider_released integer := 0;
begin
  if p_delivery_pin is null or btrim(p_delivery_pin) = '' then
    raise exception 'delivery_pin is required';
  end if;

  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  select *
  into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'order not found: %', p_order_id;
  end if;

  if v_actor.role <> 'admin' then
    if v_actor.role <> 'rider' or v_order.rider_profile_id is distinct from p_actor_profile_id then
      raise exception 'only the assigned rider can confirm delivery for order %', p_order_id;
    end if;
  end if;

  if v_order.status <> 'in_transit' then
    raise exception 'order % must be in_transit before delivery can be confirmed; current status is %', p_order_id, v_order.status;
  end if;

  if not v_order.settlement_locked then
    raise exception 'settlement must be initialized before order % can be delivered', p_order_id;
  end if;

  if v_order.rider_profile_id is not null and v_order.rider_earning_amount is null then
    raise exception 'rider earning amount must be initialized before order % can be delivered', p_order_id;
  end if;

  if v_order.delivery_pin_hash is null or v_order.delivery_pin_expires_at is null then
    raise exception 'order % does not have an active delivery PIN', p_order_id;
  end if;

  if v_order.delivery_pin_used_at is not null then
    raise exception 'delivery PIN for order % has already been used', p_order_id;
  end if;

  if v_order.delivery_pin_expires_at < timezone('utc', now()) then
    raise exception 'delivery PIN for order % has expired', p_order_id;
  end if;

  if public._hash_delivery_pin(btrim(p_delivery_pin)) <> v_order.delivery_pin_hash then
    raise exception 'delivery PIN is incorrect for order %', p_order_id;
  end if;

  perform set_config('chopbox.order_transition_context', 'confirm_order_delivery_with_pin', true);

  update public.orders
  set
    status = 'delivered',
    delivered_at = coalesce(delivered_at, timezone('utc', now())),
    delivery_pin_hash = null,
    delivery_pin_plaintext = null,
    delivery_pin_expires_at = null,
    delivery_pin_used_at = timezone('utc', now())
  where id = p_order_id;

  select wa.id
  into v_student_wallet_account_id
  from public.wallet_accounts wa
  where wa.profile_id = v_order.student_profile_id;

  if v_student_wallet_account_id is not null then
    v_reserved_amount_mc := public._order_reserved_amount_mc(v_student_wallet_account_id, v_order.id);

    if v_reserved_amount_mc is not null
      and not public._order_wallet_flow_completed(v_student_wallet_account_id, v_order.id) then
      perform public.capture_order_credits(
        p_wallet_account_id => v_student_wallet_account_id,
        p_order_id => v_order.id,
        p_amount_mc => v_reserved_amount_mc,
        p_description => 'Order credits captured by delivery PIN confirmation',
        p_metadata => coalesce(p_metadata, '{}'::jsonb)
      );
    end if;
  end if;

  perform public._create_order_earnings(v_order.id);

  if v_order.rider_profile_id is not null and v_order.rider_earning_status = 'pending' then
    update public.rider_earnings
    set
      settlement_status = 'available',
      available_at = coalesce(available_at, timezone('utc', now()))
    where order_id = p_order_id
      and settlement_status = 'pending';

    get diagnostics v_rider_released = row_count;

    if v_rider_released = 0 then
      raise exception 'rider earnings could not be released for order %', p_order_id;
    end if;

    update public.orders
    set
      rider_earning_status = 'available',
      rider_earned_at = coalesce(rider_earned_at, timezone('utc', now()))
    where id = p_order_id
      and rider_earning_status = 'pending';
  end if;

  insert into public.order_events (
    order_id,
    event_type,
    actor_profile_id,
    actor_role,
    from_status,
    to_status,
    metadata
  )
  values (
    p_order_id,
    'delivery_confirmed',
    p_actor_profile_id,
    v_actor.role,
    'in_transit',
    'delivered',
    coalesce(p_metadata, '{}'::jsonb)
      || case
        when p_note is null then '{}'::jsonb
        else jsonb_build_object('note', p_note)
      end
  );

  insert into public.order_events (
    order_id,
    event_type,
    actor_profile_id,
    actor_role,
    from_status,
    to_status,
    metadata
  )
  values (
    p_order_id,
    'delivered',
    p_actor_profile_id,
    v_actor.role,
    'in_transit',
    'delivered',
    coalesce(p_metadata, '{}'::jsonb)
  );

  return jsonb_build_object(
    'order_id', p_order_id,
    'from_status', 'in_transit',
    'to_status', 'delivered',
    'actor_profile_id', p_actor_profile_id,
    'actor_role', v_actor.role,
    'rider_earning_status', case
      when v_order.rider_profile_id is not null and v_order.rider_earning_status = 'pending' then 'available'
      else v_order.rider_earning_status
    end
  );
end;
$$;

create or replace function public.admin_mark_payout_paid(
  p_payout_request_id uuid,
  p_actor_profile_id uuid,
  p_payout_reference text default null,
  p_admin_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_request public.payout_requests%rowtype;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can mark payout requests paid';
  end if;

  select *
  into v_request
  from public.payout_requests
  where id = p_payout_request_id
  for update;

  if not found then
    raise exception 'payout request not found: %', p_payout_request_id;
  end if;

  if v_request.status <> 'approved' then
    raise exception 'payout request % must be approved before payment; current status is %', p_payout_request_id, v_request.status;
  end if;

  update public.payout_requests
  set
    status = 'paid',
    paid_at = timezone('utc', now()),
    paid_by_profile_id = p_actor_profile_id,
    payout_reference = p_payout_reference,
    admin_note = p_admin_note
  where id = p_payout_request_id;

  update public.vendor_earnings ve
  set
    settlement_status = 'settled',
    settled_at = coalesce(ve.settled_at, timezone('utc', now()))
  from public.payout_request_items pri
  where pri.payout_request_id = p_payout_request_id
    and pri.vendor_earning_id = ve.id;

  update public.rider_earnings re
  set
    settlement_status = 'settled',
    settled_at = coalesce(re.settled_at, timezone('utc', now()))
  from public.payout_request_items pri
  where pri.payout_request_id = p_payout_request_id
    and pri.rider_earning_id = re.id;

  perform set_config('chopbox.order_transition_context', 'admin_mark_payout_paid', true);

  update public.orders o
  set
    rider_earning_status = 'paid_out',
    rider_earned_at = coalesce(o.rider_earned_at, timezone('utc', now()))
  from public.rider_earnings re
  join public.payout_request_items pri
    on pri.rider_earning_id = re.id
  where pri.payout_request_id = p_payout_request_id
    and re.order_id = o.id
    and o.rider_earning_status <> 'paid_out';

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'payout_paid',
    p_target_table => 'payout_requests',
    p_target_id => p_payout_request_id,
    p_payout_request_id => p_payout_request_id,
    p_metadata => jsonb_build_object(
      'beneficiary_profile_id', v_request.beneficiary_profile_id,
      'beneficiary_role', v_request.beneficiary_role,
      'request_type', v_request.request_type,
      'total_amount_mc', v_request.total_amount_mc,
      'previous_status', v_request.status,
      'new_status', 'paid',
      'payout_reference', p_payout_reference,
      'admin_note', p_admin_note
    )
  );

  return jsonb_build_object(
    'payout_request_id', p_payout_request_id,
    'status', 'paid'
  );
end;
$$;

commit;
