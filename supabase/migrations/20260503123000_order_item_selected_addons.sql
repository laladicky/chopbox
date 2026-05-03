begin;

alter table public.order_items
add column if not exists selected_addons jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'order_items_selected_addons_is_array'
  ) then
    alter table public.order_items
    add constraint order_items_selected_addons_is_array
    check (jsonb_typeof(selected_addons) = 'array');
  end if;
end $$;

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
  v_selected_addons jsonb;
  v_normalized_addons jsonb;
  v_addon jsonb;
  v_menu_addon jsonb;
  v_addons_total_mc numeric(14,2);
  v_unit_price_mc numeric(14,2);
  v_subtotal_mc numeric(14,2) := 0;
  v_total_quantity integer := 0;
  v_now timestamptz := timezone('utc', now());
  v_dropoff_room_note text := nullif(btrim(coalesce(p_dropoff_room_note, '')), '');
  v_dropoff_display_address text;
  v_settlement jsonb;
  v_vendor_max_active_orders integer := 6;
  v_vendor_active_order_count integer := 0;
  v_vendor_ceiling integer := public.get_operational_setting_int('max_orders_per_vendor', 6);
  v_client_request_key text := nullif(btrim(coalesce(p_metadata ->> 'client_request_key', '')), '');
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'items must be a non-empty array';
  end if;

  if p_delivery_fee_mc is null or p_delivery_fee_mc < 0 then
    raise exception 'delivery_fee_mc must be 0 or greater';
  end if;

  if v_client_request_key is not null then
    perform pg_advisory_xact_lock(hashtext(p_student_profile_id::text || ':' || v_client_request_key));

    select o.*
    into v_order
    from public.order_events oe
    join public.orders o
      on o.id = oe.order_id
    where oe.actor_profile_id = p_student_profile_id
      and oe.event_type = 'created'
      and coalesce(oe.metadata ->> 'client_request_key', '') = v_client_request_key
    order by oe.created_at desc
    limit 1;

    if found then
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
        'gross_order_amount', v_order.gross_order_amount,
        'platform_fee_amount', v_order.platform_fee_amount,
        'vendor_net_amount', v_order.vendor_net_amount,
        'platform_fee_rate', v_order.platform_fee_rate,
        'rider_earning_amount', v_order.rider_earning_amount,
        'rider_earning_currency', v_order.rider_earning_currency,
        'rider_earning_status', v_order.rider_earning_status,
        'settlement_locked', v_order.settlement_locked
      );
    end if;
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
    v_vendor_max_active_orders := least(coalesce(v_vendor_settings.max_active_orders, 6), v_vendor_ceiling);

    if not coalesce(v_vendor_settings.is_open, true) then
      raise exception 'This vendor is temporarily closed right now. Please choose another vendor.';
    end if;
  else
    v_vendor_max_active_orders := v_vendor_ceiling;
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

    v_selected_addons := coalesce(v_item -> 'selected_addons', '[]'::jsonb);

    if jsonb_typeof(v_selected_addons) <> 'array' then
      raise exception 'selected_addons must be an array';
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

    v_addons_total_mc := 0;

    for v_addon in
      select value
      from jsonb_array_elements(v_selected_addons)
    loop
      if not (v_addon ? 'id') then
        raise exception 'each selected add-on must include id';
      end if;

      select value
      into v_menu_addon
      from jsonb_array_elements(coalesce(v_menu_item.addons, '[]'::jsonb))
      where value ->> 'id' = v_addon ->> 'id'
      limit 1;

      if not found then
        raise exception 'selected add-on % is not available for menu item %', v_addon ->> 'id', v_menu_item.id;
      end if;

      v_addons_total_mc := v_addons_total_mc + coalesce((v_menu_addon ->> 'price_mc')::numeric, 0);
    end loop;

    v_unit_price_mc := v_menu_item.price_mc + v_addons_total_mc;
    v_subtotal_mc := v_subtotal_mc + (v_unit_price_mc * v_quantity);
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
    v_selected_addons := coalesce(v_item -> 'selected_addons', '[]'::jsonb);
    v_normalized_addons := '[]'::jsonb;
    v_addons_total_mc := 0;

    select *
    into v_menu_item
    from public.vendor_menu_items
    where id = (v_item ->> 'menu_item_id')::uuid;

    for v_addon in
      select value
      from jsonb_array_elements(v_selected_addons)
    loop
      select value
      into v_menu_addon
      from jsonb_array_elements(coalesce(v_menu_item.addons, '[]'::jsonb))
      where value ->> 'id' = v_addon ->> 'id'
      limit 1;

      if not found then
        raise exception 'selected add-on % is not available for menu item %', v_addon ->> 'id', v_menu_item.id;
      end if;

      v_addons_total_mc := v_addons_total_mc + coalesce((v_menu_addon ->> 'price_mc')::numeric, 0);
      v_normalized_addons := v_normalized_addons || jsonb_build_array(
        jsonb_build_object(
          'id', v_menu_addon ->> 'id',
          'name', v_menu_addon ->> 'name',
          'price_mc', coalesce((v_menu_addon ->> 'price_mc')::numeric, 0)
        )
      );
    end loop;

    v_unit_price_mc := v_menu_item.price_mc + v_addons_total_mc;

    insert into public.order_items (
      order_id,
      menu_item_id,
      item_name,
      selected_addons,
      unit_price_mc,
      quantity,
      line_total_mc
    )
    values (
      v_order.id,
      v_menu_item.id,
      v_menu_item.name,
      v_normalized_addons,
      v_unit_price_mc,
      v_quantity,
      v_unit_price_mc * v_quantity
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
