begin;

create table if not exists public.operational_settings (
  setting_key text primary key,
  label text not null,
  description text not null default '',
  value_integer integer not null,
  updated_at timestamptz not null default timezone('utc', now()),
  updated_by_profile_id uuid references public.profiles (id)
);

insert into public.operational_settings (
  setting_key,
  label,
  description,
  value_integer
)
values
  (
    'max_orders_per_vendor',
    'Max orders per vendor',
    'Global ceiling for active vendor orders before new checkouts are paused.',
    6
  ),
  (
    'max_batch_size',
    'Max batch size',
    'Maximum number of same-vendor orders a rider can carry in one active run.',
    2
  ),
  (
    'rider_job_limit',
    'Rider job limit',
    'Global ceiling for concurrent rider jobs across pickup and delivery.',
    2
  )
on conflict (setting_key) do nothing;

alter table public.operational_settings enable row level security;
alter table public.operational_settings force row level security;

drop policy if exists operational_settings_select_admin_only on public.operational_settings;
create policy operational_settings_select_admin_only
on public.operational_settings
for select
using (public.is_admin());

create or replace function public.get_operational_setting_int(
  p_setting_key text,
  p_default integer
)
returns integer
language sql
stable
as $$
  select coalesce(
    (
      select value_integer
      from public.operational_settings
      where setting_key = p_setting_key
    ),
    p_default
  );
$$;

create or replace function public.admin_update_operational_settings(
  p_actor_profile_id uuid,
  p_max_orders_per_vendor integer,
  p_max_batch_size integer,
  p_rider_job_limit integer
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_previous_vendor_limit integer := public.get_operational_setting_int('max_orders_per_vendor', 6);
  v_previous_batch_limit integer := public.get_operational_setting_int('max_batch_size', 2);
  v_previous_rider_limit integer := public.get_operational_setting_int('rider_job_limit', 2);
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can update operational settings';
  end if;

  if p_max_orders_per_vendor is null or p_max_orders_per_vendor < 2 or p_max_orders_per_vendor > 20 then
    raise exception 'Max orders per vendor must be between 2 and 20.';
  end if;

  if p_max_batch_size is null or p_max_batch_size < 1 or p_max_batch_size > 2 then
    raise exception 'Max batch size must stay between 1 and 2 in the current batching model.';
  end if;

  if p_rider_job_limit is null or p_rider_job_limit < 1 or p_rider_job_limit > 2 then
    raise exception 'Rider job limit must stay between 1 and 2 in the current batching model.';
  end if;

  if p_rider_job_limit < p_max_batch_size then
    raise exception 'Rider job limit cannot be lower than max batch size.';
  end if;

  if v_previous_vendor_limit = p_max_orders_per_vendor
    and v_previous_batch_limit = p_max_batch_size
    and v_previous_rider_limit = p_rider_job_limit then
    return jsonb_build_object(
      'updated', false,
      'max_orders_per_vendor', v_previous_vendor_limit,
      'max_batch_size', v_previous_batch_limit,
      'rider_job_limit', v_previous_rider_limit
    );
  end if;

  insert into public.operational_settings (
    setting_key,
    label,
    description,
    value_integer,
    updated_at,
    updated_by_profile_id
  )
  values
    (
      'max_orders_per_vendor',
      'Max orders per vendor',
      'Global ceiling for active vendor orders before new checkouts are paused.',
      p_max_orders_per_vendor,
      timezone('utc', now()),
      p_actor_profile_id
    ),
    (
      'max_batch_size',
      'Max batch size',
      'Maximum number of same-vendor orders a rider can carry in one active run.',
      p_max_batch_size,
      timezone('utc', now()),
      p_actor_profile_id
    ),
    (
      'rider_job_limit',
      'Rider job limit',
      'Global ceiling for concurrent rider jobs across pickup and delivery.',
      p_rider_job_limit,
      timezone('utc', now()),
      p_actor_profile_id
    )
  on conflict (setting_key) do update
  set
    label = excluded.label,
    description = excluded.description,
    value_integer = excluded.value_integer,
    updated_at = excluded.updated_at,
    updated_by_profile_id = excluded.updated_by_profile_id;

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'order_admin_action',
    p_target_table => 'operational_settings',
    p_metadata => jsonb_build_object(
      'admin_action', 'update_operational_settings',
      'previous', jsonb_build_object(
        'max_orders_per_vendor', v_previous_vendor_limit,
        'max_batch_size', v_previous_batch_limit,
        'rider_job_limit', v_previous_rider_limit
      ),
      'next', jsonb_build_object(
        'max_orders_per_vendor', p_max_orders_per_vendor,
        'max_batch_size', p_max_batch_size,
        'rider_job_limit', p_rider_job_limit
      )
    )
  );

  return jsonb_build_object(
    'updated', true,
    'max_orders_per_vendor', p_max_orders_per_vendor,
    'previous_max_orders_per_vendor', v_previous_vendor_limit,
    'max_batch_size', p_max_batch_size,
    'previous_max_batch_size', v_previous_batch_limit,
    'rider_job_limit', p_rider_job_limit,
    'previous_rider_job_limit', v_previous_rider_limit
  );
end;
$$;

create or replace function public.admin_override_order_status(
  p_actor_profile_id uuid,
  p_order_id uuid,
  p_next_status public.order_status,
  p_note text default null,
  p_reason text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_order public.orders%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_result jsonb;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can override order status';
  end if;

  select *
  into v_order
  from public.orders
  where id = p_order_id;

  if not found then
    raise exception 'order not found: %', p_order_id;
  end if;

  if p_next_status in ('rider_assigned', 'delivered') then
    raise exception 'status % must be handled through its dedicated workflow', p_next_status;
  end if;

  v_result := public.transition_order_status(
    p_order_id => p_order_id,
    p_actor_profile_id => p_actor_profile_id,
    p_next_status => p_next_status,
    p_note => v_note,
    p_reason => v_reason,
    p_metadata => coalesce(p_metadata, '{}'::jsonb)
      || jsonb_build_object('admin_override', true)
  );

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'order_admin_action',
    p_target_table => 'orders',
    p_target_id => p_order_id,
    p_order_id => p_order_id,
    p_metadata => jsonb_build_object(
      'admin_action', 'override_order_status',
      'order_id', p_order_id,
      'old_status', coalesce(v_result ->> 'from_status', v_order.status::text),
      'new_status', p_next_status,
      'note', v_note,
      'reason', v_reason
    )
  );

  return v_result || jsonb_build_object(
    'admin_override', true
  );
end;
$$;

create or replace function public.assign_rider_to_order(
  p_order_id uuid,
  p_actor_profile_id uuid,
  p_rider_profile_id uuid,
  p_note text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
as $$
declare
  v_order public.orders%rowtype;
  v_actor public.profiles%rowtype;
  v_rider public.profiles%rowtype;
  v_rider_state public.riders%rowtype;
  v_rider_username text;
  v_batch_context jsonb;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  select *
  into v_rider
  from public.profiles
  where id = p_rider_profile_id;

  if not found then
    raise exception 'rider profile not found: %', p_rider_profile_id;
  end if;

  if v_rider.role <> 'rider' then
    raise exception 'profile % is not a rider', p_rider_profile_id;
  end if;

  v_rider_username := nullif(btrim(coalesce(v_rider.username, '')), '');

  select *
  into v_rider_state
  from public.riders
  where profile_id = p_rider_profile_id
  for update;

  if not found then
    raise exception 'rider record not found: %', p_rider_profile_id;
  end if;

  if not v_rider_state.is_verified then
    raise exception 'rider % is not verified', p_rider_profile_id;
  end if;

  if not v_rider_state.is_online then
    raise exception 'rider % is offline', p_rider_profile_id;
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
    if v_actor.role <> 'vendor' then
      raise exception 'only the vendor or admin can assign a rider to order %', p_order_id;
    end if;

    if v_order.vendor_profile_id <> p_actor_profile_id then
      raise exception 'only the assigned vendor can assign a rider to order %', p_order_id;
    end if;
  end if;

  if v_order.status <> 'ready_for_pickup' then
    raise exception 'order % must be ready_for_pickup before a rider can be assigned; current status is %', p_order_id, v_order.status;
  end if;

  if v_order.rider_profile_id is not null then
    raise exception 'order % already has an assigned rider', p_order_id;
  end if;

  if v_order.scheduled_for is not null and v_order.scheduled_for > timezone('utc', now()) then
    raise exception 'order % is not actionable yet', p_order_id;
  end if;

  v_batch_context := public._assert_rider_batch_compatibility(
    p_rider_profile_id => p_rider_profile_id,
    p_candidate_vendor_profile_id => v_order.vendor_profile_id,
    p_candidate_ready_at => v_order.ready_at,
    p_candidate_placed_at => v_order.placed_at
  );

  perform set_config('chopbox.order_transition_context', 'assign_rider_to_order', true);

  update public.orders
  set
    rider_profile_id = p_rider_profile_id,
    rider_username = v_rider_username,
    status = 'rider_assigned'
  where id = p_order_id;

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
    'rider_assigned',
    p_actor_profile_id,
    v_actor.role,
    v_order.status,
    'rider_assigned',
    coalesce(p_metadata, '{}'::jsonb)
      || v_batch_context
      || jsonb_build_object(
        'assigned_rider_profile_id', p_rider_profile_id,
        'assigned_rider_username', v_rider_username,
        'assigned_by_profile_id', p_actor_profile_id,
        'actor_role', v_actor.role,
        'order_id', p_order_id
      )
      || case
        when v_note is null then '{}'::jsonb
        else jsonb_build_object('note', v_note)
      end
  );

  if v_actor.role = 'admin' then
    perform public._insert_admin_audit_log(
      p_actor_profile_id => p_actor_profile_id,
      p_action_type => 'order_admin_action',
      p_target_table => 'orders',
      p_target_id => p_order_id,
      p_order_id => p_order_id,
      p_metadata => jsonb_build_object(
        'admin_action', 'assign_rider',
        'order_id', p_order_id,
        'old_status', v_order.status,
        'new_status', 'rider_assigned',
        'rider_profile_id', p_rider_profile_id,
        'rider_username', v_rider_username,
        'batch_mode', coalesce(v_batch_context ->> 'batch_mode', 'new_run'),
        'note', v_note
      )
    );
  end if;

  return jsonb_build_object(
    'order_id', p_order_id,
    'from_status', v_order.status,
    'to_status', 'rider_assigned',
    'actor_profile_id', p_actor_profile_id,
    'actor_role', v_actor.role,
    'rider_profile_id', p_rider_profile_id,
    'rider_username', v_rider_username,
    'batch_mode', coalesce(v_batch_context ->> 'batch_mode', 'new_run')
  );
end;
$$;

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
  v_rider_job_limit integer := public.get_operational_setting_int('rider_job_limit', 2);
  v_system_batch_limit integer := public.get_operational_setting_int('max_batch_size', 2);
begin
  if p_candidate_vendor_profile_id is null then
    raise exception 'candidate order is missing a vendor';
  end if;

  select least(coalesce(max_active_orders, 2), v_rider_job_limit, v_system_batch_limit)
  into v_batch_limit
  from public.riders
  where profile_id = p_rider_profile_id;

  v_batch_limit := greatest(coalesce(v_batch_limit, least(v_rider_job_limit, v_system_batch_limit, 2)), 1);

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
  v_vendor_ceiling integer := public.get_operational_setting_int('max_orders_per_vendor', 6);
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
