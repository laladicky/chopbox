begin;

alter table public.vendors
  add column if not exists max_active_orders integer not null default 6;

alter table public.riders
  add column if not exists max_active_orders integer not null default 2;

alter table public.vendors
  drop constraint if exists vendors_max_active_orders_valid;

alter table public.riders
  drop constraint if exists riders_max_active_orders_valid;

alter table public.vendors
  add constraint vendors_max_active_orders_valid
    check (max_active_orders between 1 and 25);

alter table public.riders
  add constraint riders_max_active_orders_valid
    check (max_active_orders between 1 and 2);

create index if not exists idx_orders_vendor_capacity_active
on public.orders (vendor_profile_id, status, scheduled_for, placed_at desc);

create or replace function public._assert_rider_batch_compatibility(
  p_rider_profile_id uuid,
  p_candidate_vendor_profile_id uuid,
  p_candidate_ready_at timestamptz,
  p_candidate_placed_at timestamptz
)
returns jsonb
language plpgsql
as $$
declare
  v_batch_limit integer := 2;
  v_batch_window interval := interval '10 minutes';
  v_active_count integer := 0;
  v_active_vendor_id uuid;
  v_active_reference_at timestamptz;
  v_active_status public.order_status;
  v_distinct_vendor_count integer := 0;
  v_candidate_reference_at timestamptz;
begin
  if p_candidate_vendor_profile_id is null then
    raise exception 'candidate order is missing a vendor';
  end if;

  select coalesce(max_active_orders, 2)
  into v_batch_limit
  from public.riders
  where profile_id = p_rider_profile_id;

  v_batch_limit := coalesce(v_batch_limit, 2);

  v_candidate_reference_at := public._order_batch_reference_at(p_candidate_ready_at, p_candidate_placed_at);

  if v_candidate_reference_at is null then
    raise exception 'candidate order is missing a readiness timestamp';
  end if;

  with active_orders as (
    select
      vendor_profile_id,
      public._order_batch_reference_at(ready_at, placed_at) as reference_at,
      status,
      placed_at,
      id,
      row_number() over (
        order by
          public._order_batch_reference_at(ready_at, placed_at) asc nulls last,
          placed_at asc,
          id asc
      ) as rn
    from public.orders
    where rider_profile_id = p_rider_profile_id
      and status in ('rider_assigned', 'picked_up', 'in_transit')
  ),
  active_summary as (
    select
      count(*)::integer as active_count,
      count(distinct vendor_profile_id)::integer as distinct_vendor_count
    from active_orders
  ),
  anchor_order as (
    select
      vendor_profile_id,
      reference_at,
      status
    from active_orders
    where rn = 1
  )
  select
    s.active_count,
    s.distinct_vendor_count,
    a.vendor_profile_id,
    a.reference_at,
    a.status
  into
    v_active_count,
    v_distinct_vendor_count,
    v_active_vendor_id,
    v_active_reference_at,
    v_active_status
  from active_summary s
  left join anchor_order a on true;

  if v_active_count = 0 then
    return jsonb_build_object(
      'batch_mode', 'new_run',
      'active_order_count', 0,
      'batch_limit', v_batch_limit,
      'batch_window_minutes', 10
    );
  end if;

  if v_active_count >= v_batch_limit then
    raise exception 'You already have % active orders. Complete one before adding another.', v_batch_limit;
  end if;

  if v_distinct_vendor_count > 1 then
    raise exception 'This rider already has incompatible active orders.';
  end if;

  if v_active_status not in ('rider_assigned', 'picked_up') then
    raise exception 'Complete the current delivery leg before adding another order.';
  end if;

  if v_active_vendor_id is distinct from p_candidate_vendor_profile_id then
    raise exception 'Batching only supports orders from the same vendor.';
  end if;

  if v_active_reference_at is null then
    raise exception 'Existing active order is missing a readiness timestamp.';
  end if;

  if abs(extract(epoch from (v_candidate_reference_at - v_active_reference_at))) > extract(epoch from v_batch_window) then
    raise exception 'Only orders ready within 10 minutes can be batched together.';
  end if;

  return jsonb_build_object(
    'batch_mode', 'add_to_run',
    'active_order_count', v_active_count,
    'batch_limit', v_batch_limit,
    'batch_window_minutes', 10,
    'batch_vendor_profile_id', v_active_vendor_id,
    'batch_reference_at', v_active_reference_at
  );
end;
$$;

create or replace function public.place_order(
  p_student_profile_id uuid,
  p_vendor_profile_id uuid,
  p_items jsonb,
  p_delivery_fee_mc numeric(14,2) default 0,
  p_scheduled_for timestamptz default null,
  p_dropoff_location_id uuid default null,
  p_dropoff_room_note text default null,
  p_note text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
as $$
declare
  v_student public.profiles%rowtype;
  v_vendor public.profiles%rowtype;
  v_vendor_settings public.vendors%rowtype;
  v_dropoff_location public.dropoff_locations%rowtype;
  v_wallet_account_id uuid;
  v_order public.orders%rowtype;
  v_item jsonb;
  v_menu_item public.vendor_menu_items%rowtype;
  v_quantity integer;
  v_subtotal_mc numeric(14,2) := 0;
  v_total_quantity integer := 0;
  v_now timestamptz := timezone('utc', now());
  v_dropoff_room_note text := nullif(btrim(coalesce(p_dropoff_room_note, '')), '');
  v_dropoff_display_address text;
  v_settlement jsonb;
  v_vendor_max_active_orders integer := 6;
  v_vendor_active_order_count integer := 0;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'items must be a non-empty array';
  end if;

  if p_delivery_fee_mc is null or p_delivery_fee_mc < 0 then
    raise exception 'delivery_fee_mc must be 0 or greater';
  end if;

  if p_dropoff_location_id is null then
    raise exception 'dropoff_location_id is required';
  end if;

  if v_dropoff_room_note is not null and char_length(v_dropoff_room_note) > 120 then
    raise exception 'dropoff_room_note must be 120 characters or fewer';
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
  into v_dropoff_location
  from public.dropoff_locations
  where id = p_dropoff_location_id
    and is_active = true;

  if not found then
    raise exception 'selected drop-off location is not available';
  end if;

  v_dropoff_display_address := public.compose_dropoff_display_address(
    p_name => v_dropoff_location.name,
    p_zone => v_dropoff_location.zone,
    p_room_note => v_dropoff_room_note
  );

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

  select *
  into v_vendor_settings
  from public.vendors
  where profile_id = p_vendor_profile_id
  for update;

  if found then
    v_vendor_max_active_orders := coalesce(v_vendor_settings.max_active_orders, 6);
  end if;

  select count(*)::integer
  into v_vendor_active_order_count
  from public.orders
  where vendor_profile_id = p_vendor_profile_id
    and status in ('placed', 'accepted', 'preparing', 'ready_for_pickup', 'rider_assigned')
    and (scheduled_for is null or scheduled_for <= v_now);

  if v_vendor_active_order_count >= v_vendor_max_active_orders then
    raise exception 'This vendor is handling the maximum number of active orders right now. Please try again shortly.';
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
    dropoff_location_id,
    dropoff_location_code,
    dropoff_location_name,
    dropoff_lat,
    dropoff_lng,
    dropoff_zone,
    dropoff_room_note,
    dropoff_display_address,
    student_username
  )
  values (
    p_student_profile_id,
    p_vendor_profile_id,
    v_subtotal_mc,
    p_delivery_fee_mc,
    v_subtotal_mc + p_delivery_fee_mc,
    p_scheduled_for,
    v_dropoff_display_address,
    v_dropoff_location.id,
    v_dropoff_location.code,
    v_dropoff_location.name,
    v_dropoff_location.lat,
    v_dropoff_location.lng,
    v_dropoff_location.zone,
    v_dropoff_room_note,
    v_dropoff_display_address,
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
        'delivery_location', v_dropoff_display_address,
        'dropoff_location_id', v_dropoff_location.id,
        'dropoff_location_code', v_dropoff_location.code,
        'dropoff_location_name', v_dropoff_location.name,
        'dropoff_zone', v_dropoff_location.zone,
        'dropoff_room_note', v_dropoff_room_note,
        'dropoff_display_address', v_dropoff_display_address,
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
        'delivery_location', v_dropoff_display_address,
        'dropoff_location_id', v_dropoff_location.id,
        'dropoff_location_code', v_dropoff_location.code,
        'dropoff_location_name', v_dropoff_location.name,
        'dropoff_zone', v_dropoff_location.zone,
        'dropoff_room_note', v_dropoff_room_note,
        'dropoff_display_address', v_dropoff_display_address,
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
    'dropoff_location_id', v_order.dropoff_location_id,
    'dropoff_location_code', v_order.dropoff_location_code,
    'dropoff_location_name', v_order.dropoff_location_name,
    'dropoff_lat', v_order.dropoff_lat,
    'dropoff_lng', v_order.dropoff_lng,
    'dropoff_zone', v_order.dropoff_zone,
    'dropoff_room_note', v_order.dropoff_room_note,
    'dropoff_display_address', v_order.dropoff_display_address,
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

commit;
