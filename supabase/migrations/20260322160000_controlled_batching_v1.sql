begin;

create or replace function public._order_batch_reference_at(
  p_ready_at timestamptz,
  p_placed_at timestamptz
)
returns timestamptz
language sql
immutable
as $$
  select coalesce(p_ready_at, p_placed_at)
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
  v_batch_limit constant integer := 2;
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

  v_candidate_reference_at := public._order_batch_reference_at(p_candidate_ready_at, p_candidate_placed_at);

  if v_candidate_reference_at is null then
    raise exception 'candidate order is missing a readiness timestamp';
  end if;

  select
    count(*)::integer,
    count(distinct vendor_profile_id)::integer,
    min(vendor_profile_id),
    min(public._order_batch_reference_at(ready_at, placed_at)),
    min(status)
  into
    v_active_count,
    v_distinct_vendor_count,
    v_active_vendor_id,
    v_active_reference_at,
    v_active_status
  from public.orders
  where rider_profile_id = p_rider_profile_id
    and status in ('rider_assigned', 'picked_up', 'in_transit');

  if v_active_count = 0 then
    return jsonb_build_object(
      'batch_mode', 'new_run',
      'active_order_count', 0,
      'batch_limit', v_batch_limit,
      'batch_window_minutes', 10
    );
  end if;

  if v_active_count >= v_batch_limit then
    raise exception 'You already have 2 active orders. Complete one before adding another.';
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

create or replace function public.claim_order_as_rider(
  p_order_id uuid,
  p_rider_profile_id uuid,
  p_note text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
as $$
declare
  v_order public.orders%rowtype;
  v_rider public.profiles%rowtype;
  v_rider_state public.riders%rowtype;
  v_batch_context jsonb;
  v_rider_username text;
begin
  select *
  into v_rider
  from public.profiles
  where id = p_rider_profile_id
  for update;

  if not found then
    raise exception 'rider profile not found: %', p_rider_profile_id;
  end if;

  if v_rider.role <> 'rider' then
    raise exception 'only riders can claim delivery jobs';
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
    if v_rider_state.rejected_at is not null then
      raise exception 'Your rider verification was rejected.';
    end if;

    raise exception 'Your rider verification is still pending.';
  end if;

  if not v_rider_state.is_online then
    raise exception 'Go online before claiming jobs.';
  end if;

  select *
  into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'order not found: %', p_order_id;
  end if;

  if v_order.status <> 'ready_for_pickup' then
    raise exception 'order % is no longer available to claim; current status is %', p_order_id, v_order.status;
  end if;

  if v_order.rider_profile_id is not null then
    raise exception 'order % has already been claimed by another rider', p_order_id;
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

  perform set_config('chopbox.order_transition_context', 'claim_order_as_rider', true);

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
    p_rider_profile_id,
    'rider',
    v_order.status,
    'rider_assigned',
    coalesce(p_metadata, '{}'::jsonb)
      || v_batch_context
      || jsonb_build_object(
        'assigned_rider_profile_id', p_rider_profile_id,
        'assigned_rider_username', v_rider_username,
        'assigned_by_profile_id', p_rider_profile_id,
        'actor_role', 'rider',
        'order_id', p_order_id,
        'assignment_source', 'rider_claim'
      )
      || case
        when p_note is null then '{}'::jsonb
        else jsonb_build_object('note', p_note)
      end
  );

  return jsonb_build_object(
    'order_id', p_order_id,
    'from_status', v_order.status,
    'to_status', 'rider_assigned',
    'actor_profile_id', p_rider_profile_id,
    'actor_role', 'rider',
    'rider_profile_id', p_rider_profile_id,
    'rider_username', v_rider_username,
    'batch_mode', coalesce(v_batch_context->>'batch_mode', 'new_run'),
    'active_jobs_after_claim', coalesce((v_batch_context->>'active_order_count')::integer, 0) + 1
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
  );

  return jsonb_build_object(
    'order_id', p_order_id,
    'from_status', v_order.status,
    'to_status', 'rider_assigned',
    'actor_profile_id', p_actor_profile_id,
    'actor_role', v_actor.role,
    'rider_profile_id', p_rider_profile_id,
    'rider_username', v_rider_username,
    'batch_mode', coalesce(v_batch_context->>'batch_mode', 'new_run')
  );
end;
$$;

commit;
