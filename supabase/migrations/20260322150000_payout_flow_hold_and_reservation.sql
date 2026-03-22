begin;

alter type public.settlement_status add value if not exists 'on_hold' after 'pending';

drop index if exists uq_payout_request_items_vendor_earning_id;
drop index if exists uq_payout_request_items_rider_earning_id;

create index if not exists idx_payout_request_items_vendor_earning_id
on public.payout_request_items (vendor_earning_id)
where vendor_earning_id is not null;

create index if not exists idx_payout_request_items_rider_earning_id
on public.payout_request_items (rider_earning_id)
where rider_earning_id is not null;

drop function if exists public._create_payout_request(
  uuid,
  public.profile_role,
  public.payout_request_type,
  numeric,
  text
);

drop function if exists public.rider_request_payout(
  uuid,
  text
);

drop function if exists public.vendor_request_payout(
  uuid,
  text
);

create or replace function public._refresh_vendor_earnings_availability(
  p_vendor_profile_id uuid default null
)
returns integer
language plpgsql
as $$
declare
  v_updated integer := 0;
begin
  update public.vendor_earnings
  set
    settlement_status = 'available'::public.settlement_status,
    available_at = coalesce(available_at, timezone('utc', now()))
  where settlement_status = 'on_hold'::public.settlement_status
    and available_at is not null
    and available_at <= timezone('utc', now())
    and (p_vendor_profile_id is null or vendor_profile_id = p_vendor_profile_id);

  get diagnostics v_updated = row_count;

  return v_updated;
end;
$$;

create or replace function public.get_available_payout_balance(
  p_actor_profile_id uuid
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_available_amount_ghs numeric(14,2) := 0;
  v_reserved_amount_ghs numeric(14,2) := 0;
  v_on_hold_amount_ghs numeric(14,2) := 0;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role not in ('vendor', 'rider') then
    raise exception 'only vendors and riders can inspect payout balances';
  end if;

  if v_actor.role = 'vendor' then
    perform public._refresh_vendor_earnings_availability(p_actor_profile_id);

    select
      coalesce(sum(greatest(
        ve.net_amount_mc
        - coalesce((
          select sum(pri.amount_mc)
          from public.payout_request_items pri
          join public.payout_requests pr on pr.id = pri.payout_request_id
          where pri.vendor_earning_id = ve.id
            and pr.status in ('requested', 'approved')
        ), 0)
        - coalesce((
          select sum(pri.amount_mc)
          from public.payout_request_items pri
          join public.payout_requests pr on pr.id = pri.payout_request_id
          where pri.vendor_earning_id = ve.id
            and pr.status = 'paid'
        ), 0),
        0
      )), 0),
      coalesce(sum(coalesce((
        select sum(pri.amount_mc)
        from public.payout_request_items pri
        join public.payout_requests pr on pr.id = pri.payout_request_id
        where pri.vendor_earning_id = ve.id
          and pr.status in ('requested', 'approved')
      ), 0)), 0),
      coalesce(sum(greatest(
        ve.net_amount_mc
        - coalesce((
          select sum(pri.amount_mc)
          from public.payout_request_items pri
          join public.payout_requests pr on pr.id = pri.payout_request_id
          where pri.vendor_earning_id = ve.id
            and pr.status in ('requested', 'approved', 'paid')
        ), 0),
        0
      )), 0)
    into v_available_amount_ghs, v_reserved_amount_ghs, v_on_hold_amount_ghs
    from public.vendor_earnings ve
    where ve.vendor_profile_id = p_actor_profile_id
      and ve.settlement_status = 'available'::public.settlement_status;

    select v_on_hold_amount_ghs + coalesce(sum(greatest(
      ve.net_amount_mc
      - coalesce((
        select sum(pri.amount_mc)
        from public.payout_request_items pri
        join public.payout_requests pr on pr.id = pri.payout_request_id
        where pri.vendor_earning_id = ve.id
          and pr.status in ('requested', 'approved', 'paid')
      ), 0),
      0
    )), 0)
    into v_on_hold_amount_ghs
    from public.vendor_earnings ve
    where ve.vendor_profile_id = p_actor_profile_id
      and ve.settlement_status = 'on_hold'::public.settlement_status;
  else
    select
      coalesce(sum(greatest(
        re.net_amount_mc
        - coalesce((
          select sum(pri.amount_mc)
          from public.payout_request_items pri
          join public.payout_requests pr on pr.id = pri.payout_request_id
          where pri.rider_earning_id = re.id
            and pr.status in ('requested', 'approved')
        ), 0)
        - coalesce((
          select sum(pri.amount_mc)
          from public.payout_request_items pri
          join public.payout_requests pr on pr.id = pri.payout_request_id
          where pri.rider_earning_id = re.id
            and pr.status = 'paid'
        ), 0),
        0
      )), 0),
      coalesce(sum(coalesce((
        select sum(pri.amount_mc)
        from public.payout_request_items pri
        join public.payout_requests pr on pr.id = pri.payout_request_id
        where pri.rider_earning_id = re.id
          and pr.status in ('requested', 'approved')
      ), 0)), 0)
    into v_available_amount_ghs, v_reserved_amount_ghs
    from public.rider_earnings re
    where re.rider_profile_id = p_actor_profile_id
      and re.settlement_status = 'available'::public.settlement_status;
  end if;

  return jsonb_build_object(
    'profile_id', p_actor_profile_id,
    'role', v_actor.role,
    'available_amount_ghs', round(v_available_amount_ghs, 2),
    'reserved_amount_ghs', round(v_reserved_amount_ghs, 2),
    'on_hold_amount_ghs', round(v_on_hold_amount_ghs, 2)
  );
end;
$$;

create or replace function public._create_payout_request(
  p_actor_profile_id uuid,
  p_expected_role public.profile_role,
  p_request_type public.payout_request_type,
  p_requested_amount_ghs numeric(14,2),
  p_requested_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_request_id uuid;
  v_remaining_amount_ghs numeric(14,2);
  v_allocated_amount_ghs numeric(14,2) := 0;
  v_allocated_item_count integer := 0;
  v_row record;
  v_allocation_amount numeric(14,2);
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> p_expected_role then
    raise exception 'only % can create this payout request', p_expected_role;
  end if;

  if (p_expected_role = 'rider' and p_request_type <> 'rider_withdrawal')
    or (p_expected_role = 'vendor' and p_request_type <> 'vendor_payout') then
    raise exception 'payout request type % does not match beneficiary role %', p_request_type, p_expected_role;
  end if;

  if p_requested_amount_ghs is null or p_requested_amount_ghs <= 0 then
    raise exception 'requested_amount_ghs must be greater than 0';
  end if;

  if p_expected_role = 'vendor' then
    perform public._refresh_vendor_earnings_availability(p_actor_profile_id);
  end if;

  insert into public.payout_requests (
    beneficiary_profile_id,
    beneficiary_role,
    request_type,
    total_amount_mc,
    requested_note
  )
  values (
    p_actor_profile_id,
    p_expected_role,
    p_request_type,
    round(p_requested_amount_ghs, 2),
    p_requested_note
  )
  returning id into v_request_id;

  v_remaining_amount_ghs := round(p_requested_amount_ghs, 2);

  if p_expected_role = 'rider' then
    for v_row in
      with eligible as (
        select
          re.id,
          re.created_at,
          greatest(
            re.net_amount_mc
            - coalesce((
              select sum(pri.amount_mc)
              from public.payout_request_items pri
              join public.payout_requests pr on pr.id = pri.payout_request_id
              where pri.rider_earning_id = re.id
                and pr.status in ('requested', 'approved')
            ), 0)
            - coalesce((
              select sum(pri.amount_mc)
              from public.payout_request_items pri
              join public.payout_requests pr on pr.id = pri.payout_request_id
              where pri.rider_earning_id = re.id
                and pr.status = 'paid'
            ), 0),
            0
          ) as remaining_amount_ghs
        from public.rider_earnings re
        where re.rider_profile_id = p_actor_profile_id
          and re.settlement_status = 'available'::public.settlement_status
        order by re.created_at, re.id
        for update skip locked
      )
      select *
      from eligible
      where remaining_amount_ghs > 0
    loop
      exit when v_remaining_amount_ghs <= 0;

      v_allocation_amount := least(v_row.remaining_amount_ghs, v_remaining_amount_ghs);

      insert into public.payout_request_items (
        payout_request_id,
        rider_earning_id,
        amount_mc
      )
      values (
        v_request_id,
        v_row.id,
        v_allocation_amount
      );

      v_remaining_amount_ghs := round(v_remaining_amount_ghs - v_allocation_amount, 2);
      v_allocated_amount_ghs := round(v_allocated_amount_ghs + v_allocation_amount, 2);
      v_allocated_item_count := v_allocated_item_count + 1;
    end loop;
  else
    for v_row in
      with eligible as (
        select
          ve.id,
          ve.created_at,
          greatest(
            ve.net_amount_mc
            - coalesce((
              select sum(pri.amount_mc)
              from public.payout_request_items pri
              join public.payout_requests pr on pr.id = pri.payout_request_id
              where pri.vendor_earning_id = ve.id
                and pr.status in ('requested', 'approved')
            ), 0)
            - coalesce((
              select sum(pri.amount_mc)
              from public.payout_request_items pri
              join public.payout_requests pr on pr.id = pri.payout_request_id
              where pri.vendor_earning_id = ve.id
                and pr.status = 'paid'
            ), 0),
            0
          ) as remaining_amount_ghs
        from public.vendor_earnings ve
        where ve.vendor_profile_id = p_actor_profile_id
          and ve.settlement_status = 'available'::public.settlement_status
        order by ve.created_at, ve.id
        for update skip locked
      )
      select *
      from eligible
      where remaining_amount_ghs > 0
    loop
      exit when v_remaining_amount_ghs <= 0;

      v_allocation_amount := least(v_row.remaining_amount_ghs, v_remaining_amount_ghs);

      insert into public.payout_request_items (
        payout_request_id,
        vendor_earning_id,
        amount_mc
      )
      values (
        v_request_id,
        v_row.id,
        v_allocation_amount
      );

      v_remaining_amount_ghs := round(v_remaining_amount_ghs - v_allocation_amount, 2);
      v_allocated_amount_ghs := round(v_allocated_amount_ghs + v_allocation_amount, 2);
      v_allocated_item_count := v_allocated_item_count + 1;
    end loop;
  end if;

  if v_allocated_item_count = 0 then
    raise exception 'no eligible earnings found for payout request';
  end if;

  if v_remaining_amount_ghs > 0 then
    raise exception 'requested payout amount %.2f exceeds eligible available balance by %.2f', p_requested_amount_ghs, v_remaining_amount_ghs;
  end if;

  return jsonb_build_object(
    'payout_request_id', v_request_id,
    'beneficiary_profile_id', p_actor_profile_id,
    'beneficiary_role', p_expected_role,
    'request_type', p_request_type,
    'total_amount_ghs', v_allocated_amount_ghs,
    'allocated_item_count', v_allocated_item_count
  );
end;
$$;

create or replace function public.rider_request_payout(
  p_actor_profile_id uuid,
  p_requested_amount_ghs numeric(14,2),
  p_requested_note text default null
)
returns jsonb
language plpgsql
as $$
begin
  return public._create_payout_request(
    p_actor_profile_id => p_actor_profile_id,
    p_expected_role => 'rider',
    p_request_type => 'rider_withdrawal',
    p_requested_amount_ghs => p_requested_amount_ghs,
    p_requested_note => p_requested_note
  );
end;
$$;

create or replace function public.vendor_request_payout(
  p_actor_profile_id uuid,
  p_requested_amount_ghs numeric(14,2),
  p_requested_note text default null
)
returns jsonb
language plpgsql
as $$
begin
  return public._create_payout_request(
    p_actor_profile_id => p_actor_profile_id,
    p_expected_role => 'vendor',
    p_request_type => 'vendor_payout',
    p_requested_amount_ghs => p_requested_amount_ghs,
    p_requested_note => p_requested_note
  );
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
  v_vendor_available_at timestamptz;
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

  v_vendor_available_at := coalesce(v_order.delivered_at, timezone('utc', now())) + interval '48 hours';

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
    'on_hold'::public.settlement_status,
    v_vendor_available_at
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
      (
        case v_order.rider_earning_status
          when 'paid_out' then 'settled'
          when 'available' then 'available'
          else 'pending'
        end
      )::public.settlement_status,
      case
        when v_order.rider_earning_status in ('available', 'paid_out') then coalesce(v_order.rider_earned_at, timezone('utc', now()))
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
    settlement_status = 'available'::public.settlement_status,
    available_at = coalesce(available_at, timezone('utc', now()))
  where order_id = p_order_id
    and settlement_status in ('pending'::public.settlement_status, 'on_hold'::public.settlement_status);

  get diagnostics v_vendor_updated = row_count;

  update public.rider_earnings
  set
    settlement_status = 'available'::public.settlement_status,
    available_at = coalesce(available_at, timezone('utc', now()))
  where order_id = p_order_id
    and settlement_status = 'pending'::public.settlement_status;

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
      settlement_status = 'available'::public.settlement_status,
      available_at = coalesce(available_at, timezone('utc', now()))
    where order_id = p_order_id
      and settlement_status = 'pending'::public.settlement_status;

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

create or replace function public.admin_reject_payout(
  p_payout_request_id uuid,
  p_actor_profile_id uuid,
  p_admin_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_request public.payout_requests%rowtype;
  v_released_item_count integer := 0;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can reject payout requests';
  end if;

  select *
  into v_request
  from public.payout_requests
  where id = p_payout_request_id
  for update;

  if not found then
    raise exception 'payout request not found: %', p_payout_request_id;
  end if;

  if v_request.status not in ('requested', 'approved') then
    raise exception 'payout request % cannot be rejected from status %', p_payout_request_id, v_request.status;
  end if;

  select count(*)
  into v_released_item_count
  from public.payout_request_items
  where payout_request_id = p_payout_request_id;

  update public.payout_requests
  set
    status = 'rejected',
    rejected_at = timezone('utc', now()),
    rejected_by_profile_id = p_actor_profile_id,
    admin_note = p_admin_note
  where id = p_payout_request_id;

  delete from public.payout_request_items
  where payout_request_id = p_payout_request_id;

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'payout_rejected',
    p_target_table => 'payout_requests',
    p_target_id => p_payout_request_id,
    p_payout_request_id => p_payout_request_id,
    p_metadata => jsonb_build_object(
      'beneficiary_profile_id', v_request.beneficiary_profile_id,
      'beneficiary_role', v_request.beneficiary_role,
      'request_type', v_request.request_type,
      'total_amount_mc', v_request.total_amount_mc,
      'previous_status', v_request.status,
      'new_status', 'rejected',
      'released_item_count', v_released_item_count,
      'admin_note', p_admin_note
    )
  );

  return jsonb_build_object(
    'payout_request_id', p_payout_request_id,
    'status', 'rejected',
    'released_item_count', v_released_item_count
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
    settlement_status = 'settled'::public.settlement_status,
    settled_at = coalesce(ve.settled_at, timezone('utc', now()))
  where exists (
    select 1
    from public.payout_request_items pri
    where pri.payout_request_id = p_payout_request_id
      and pri.vendor_earning_id = ve.id
  )
    and coalesce((
      select sum(pri.amount_mc)
      from public.payout_request_items pri
      join public.payout_requests pr on pr.id = pri.payout_request_id
      where pri.vendor_earning_id = ve.id
        and pr.status = 'paid'
    ), 0) >= ve.net_amount_mc;

  update public.rider_earnings re
  set
    settlement_status = 'settled'::public.settlement_status,
    settled_at = coalesce(re.settled_at, timezone('utc', now()))
  where exists (
    select 1
    from public.payout_request_items pri
    where pri.payout_request_id = p_payout_request_id
      and pri.rider_earning_id = re.id
  )
    and coalesce((
      select sum(pri.amount_mc)
      from public.payout_request_items pri
      join public.payout_requests pr on pr.id = pri.payout_request_id
      where pri.rider_earning_id = re.id
        and pr.status = 'paid'
    ), 0) >= re.net_amount_mc;

  perform set_config('chopbox.order_transition_context', 'admin_mark_payout_paid', true);

  update public.orders o
  set
    rider_earning_status = 'paid_out',
    rider_earned_at = coalesce(o.rider_earned_at, timezone('utc', now()))
  from public.rider_earnings re
  where re.order_id = o.id
    and exists (
      select 1
      from public.payout_request_items pri
      where pri.payout_request_id = p_payout_request_id
        and pri.rider_earning_id = re.id
    )
    and coalesce((
      select sum(pri.amount_mc)
      from public.payout_request_items pri
      join public.payout_requests pr on pr.id = pri.payout_request_id
      where pri.rider_earning_id = re.id
        and pr.status = 'paid'
    ), 0) >= re.net_amount_mc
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
