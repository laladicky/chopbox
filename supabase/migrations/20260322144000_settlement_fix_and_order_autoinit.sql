begin;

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
    'pending'::public.settlement_status,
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
      (
        case v_order.rider_earning_status
          when 'paid_out' then 'settled'
          when 'available' then 'available'
          else 'pending'
        end
      )::public.settlement_status,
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

create or replace function public._initialize_order_settlement_internal(
  p_order_id uuid
)
returns jsonb
language plpgsql
as $$
declare
  v_order public.orders%rowtype;
  v_gross numeric(14,2);
  v_fee_rate numeric(5,4);
  v_platform_fee numeric(14,2);
  v_vendor_net numeric(14,2);
  v_rider_earning numeric(14,2);
  v_rider_status text;
begin
  select *
  into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'order not found: %', p_order_id;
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
  v_rider_status := case
    when v_order.rider_earning_status in ('available', 'paid_out') then v_order.rider_earning_status
    else 'pending'
  end;

  perform set_config('chopbox.order_transition_context', 'initialize_order_settlement', true);

  update public.orders
  set
    gross_order_amount = v_gross,
    platform_fee_amount = v_platform_fee,
    vendor_net_amount = v_vendor_net,
    platform_fee_rate = v_fee_rate,
    rider_earning_amount = v_rider_earning,
    rider_earning_currency = 'GHS',
    rider_earning_status = v_rider_status,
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
    'rider_earning_status', v_rider_status,
    'settlement_locked', true
  );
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
  where id = p_order_id;

  if not found then
    raise exception 'order not found: %', p_order_id;
  end if;

  if v_actor.role not in ('vendor', 'admin') then
    raise exception 'only the vendor or admin can initialize settlement for order %', p_order_id;
  end if;

  if v_actor.role = 'vendor' and v_order.vendor_profile_id is distinct from p_actor_profile_id then
    raise exception 'only the vendor for order % can initialize its settlement', p_order_id;
  end if;

  return public._initialize_order_settlement_internal(p_order_id);
end;
$$;

drop function if exists public.place_order(uuid, uuid, jsonb, numeric, timestamptz, text, text, jsonb);

create or replace function public.place_order(
  p_student_profile_id uuid,
  p_vendor_profile_id uuid,
  p_items jsonb,
  p_delivery_fee_mc numeric(14,2) default 0,
  p_scheduled_for timestamptz default null,
  p_delivery_location text default null,
  p_note text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
as $$
declare
  v_student public.profiles%rowtype;
  v_vendor public.profiles%rowtype;
  v_wallet_account_id uuid;
  v_order public.orders%rowtype;
  v_item jsonb;
  v_menu_item public.vendor_menu_items%rowtype;
  v_quantity integer;
  v_subtotal_mc numeric(14,2) := 0;
  v_total_quantity integer := 0;
  v_now timestamptz := timezone('utc', now());
  v_delivery_location text := nullif(btrim(coalesce(p_delivery_location, '')), '');
  v_settlement jsonb;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'items must be a non-empty array';
  end if;

  if p_delivery_fee_mc is null or p_delivery_fee_mc < 0 then
    raise exception 'delivery_fee_mc must be 0 or greater';
  end if;

  if v_delivery_location is null then
    raise exception 'delivery_location is required';
  end if;

  if p_scheduled_for is not null then
    if p_scheduled_for <= v_now then
      raise exception 'scheduled_for must be in the future';
    end if;

    if p_scheduled_for < (v_now + interval '15 minutes') then
      raise exception 'scheduled_for must be at least 15 minutes from now';
    end if;
  end if;

  select *
  into v_student
  from public.profiles
  where id = p_student_profile_id;

  if not found then
    raise exception 'student profile not found: %', p_student_profile_id;
  end if;

  if v_student.role <> 'student' then
    raise exception 'only a student can place an order';
  end if;

  select *
  into v_vendor
  from public.profiles
  where id = p_vendor_profile_id;

  if not found then
    raise exception 'vendor profile not found: %', p_vendor_profile_id;
  end if;

  if v_vendor.role <> 'vendor' then
    raise exception 'selected profile is not a vendor';
  end if;

  select wa.id
  into v_wallet_account_id
  from public.wallet_accounts wa
  where wa.profile_id = p_student_profile_id
  for update;

  if v_wallet_account_id is null then
    raise exception 'student wallet account not found';
  end if;

  for v_item in
    select value
    from jsonb_array_elements(p_items)
  loop
    if not (v_item ? 'menu_item_id') then
      raise exception 'each item must include menu_item_id';
    end if;

    if not (v_item ? 'quantity') then
      raise exception 'each item must include quantity';
    end if;

    v_quantity := (v_item ->> 'quantity')::integer;

    if v_quantity <= 0 then
      raise exception 'item quantity must be greater than zero';
    end if;

    select *
    into v_menu_item
    from public.vendor_menu_items
    where id = (v_item ->> 'menu_item_id')::uuid
      and vendor_profile_id = p_vendor_profile_id
      and is_active = true;

    if not found then
      raise exception 'menu item % is not available for vendor %', v_item ->> 'menu_item_id', p_vendor_profile_id;
    end if;

    v_subtotal_mc := v_subtotal_mc + (v_menu_item.price_mc * v_quantity);
    v_total_quantity := v_total_quantity + v_quantity;
  end loop;

  insert into public.orders (
    student_profile_id,
    vendor_profile_id,
    subtotal_mc,
    delivery_fee_mc,
    total_amount_mc,
    scheduled_for,
    delivery_location,
    student_username
  )
  values (
    p_student_profile_id,
    p_vendor_profile_id,
    v_subtotal_mc,
    p_delivery_fee_mc,
    v_subtotal_mc + p_delivery_fee_mc,
    p_scheduled_for,
    v_delivery_location,
    nullif(btrim(coalesce(v_student.username, '')), '')
  )
  returning *
  into v_order;

  for v_item in
    select value
    from jsonb_array_elements(p_items)
  loop
    v_quantity := (v_item ->> 'quantity')::integer;

    select *
    into v_menu_item
    from public.vendor_menu_items
    where id = (v_item ->> 'menu_item_id')::uuid;

    insert into public.order_items (
      order_id,
      menu_item_id,
      item_name,
      unit_price_mc,
      quantity,
      line_total_mc
    )
    values (
      v_order.id,
      v_menu_item.id,
      v_menu_item.name,
      v_menu_item.price_mc,
      v_quantity,
      v_menu_item.price_mc * v_quantity
    );
  end loop;

  v_settlement := public._initialize_order_settlement_internal(v_order.id);

  perform public.reserve_order_credits(
    p_wallet_account_id => v_wallet_account_id,
    p_order_id => v_order.id,
    p_amount_mc => v_order.total_amount_mc,
    p_description => 'Order credits reserved when student placed order',
    p_metadata => coalesce(p_metadata, '{}'::jsonb)
      || jsonb_build_object(
        'source', 'place_order',
        'item_count', v_total_quantity,
        'delivery_location', v_delivery_location,
        'student_username', v_order.student_username
      )
      || case
        when p_scheduled_for is null then '{}'::jsonb
        else jsonb_build_object('scheduled_for', p_scheduled_for)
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
    v_order.id,
    'created',
    p_student_profile_id,
    'student',
    null,
    'placed',
    coalesce(p_metadata, '{}'::jsonb)
      || jsonb_build_object(
        'item_count', v_total_quantity,
        'delivery_location', v_delivery_location,
        'student_username', v_order.student_username,
        'gross_order_amount', v_settlement ->> 'gross_order_amount',
        'platform_fee_amount', v_settlement ->> 'platform_fee_amount',
        'vendor_net_amount', v_settlement ->> 'vendor_net_amount',
        'platform_fee_rate', v_settlement ->> 'platform_fee_rate',
        'rider_earning_amount', v_settlement ->> 'rider_earning_amount'
      )
      || case
        when p_scheduled_for is null then '{}'::jsonb
        else jsonb_build_object('scheduled_for', p_scheduled_for)
      end
      || case
        when p_note is null then '{}'::jsonb
        else jsonb_build_object('note', p_note)
      end
  );

  perform public.create_notification(
    p_profile_id => v_order.vendor_profile_id,
    p_title => 'New order placed',
    p_body => case
      when p_scheduled_for is null then format('A new order %s is waiting for review.', v_order.id)
      else format('A new scheduled order %s was placed for %s.', v_order.id, p_scheduled_for)
    end,
    p_category => 'order',
    p_order_id => v_order.id
  );

  return jsonb_build_object(
    'order_id', v_order.id,
    'status', v_order.status,
    'total_amount_mc', v_order.total_amount_mc,
    'scheduled_for', v_order.scheduled_for,
    'delivery_location', v_order.delivery_location,
    'student_username', v_order.student_username,
    'gross_order_amount', (v_settlement ->> 'gross_order_amount')::numeric,
    'platform_fee_amount', (v_settlement ->> 'platform_fee_amount')::numeric,
    'vendor_net_amount', (v_settlement ->> 'vendor_net_amount')::numeric,
    'platform_fee_rate', (v_settlement ->> 'platform_fee_rate')::numeric,
    'rider_earning_amount', (v_settlement ->> 'rider_earning_amount')::numeric,
    'rider_earning_currency', v_settlement ->> 'rider_earning_currency',
    'rider_earning_status', v_settlement ->> 'rider_earning_status',
    'settlement_locked', (v_settlement ->> 'settlement_locked')::boolean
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
    settlement_status = 'available'::public.settlement_status,
    available_at = coalesce(available_at, timezone('utc', now()))
  where order_id = p_order_id
    and settlement_status = 'pending'::public.settlement_status;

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
  from public.payout_request_items pri
  where pri.payout_request_id = p_payout_request_id
    and pri.vendor_earning_id = ve.id;

  update public.rider_earnings re
  set
    settlement_status = 'settled'::public.settlement_status,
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
