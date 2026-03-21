begin;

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
    or new.placed_at is distinct from old.placed_at
    or new.accepted_at is distinct from old.accepted_at
    or new.ready_at is distinct from old.ready_at
    or new.picked_up_at is distinct from old.picked_up_at
    or new.delivered_at is distinct from old.delivered_at
    or new.cancelled_at is distinct from old.cancelled_at
    or new.rejected_at is distinct from old.rejected_at
    or new.rider_profile_id is distinct from old.rider_profile_id
  ) and v_context not in ('transition_order_status', 'assign_rider_to_order', 'confirm_order_delivery_with_pin', 'claim_order_as_rider') then
    raise exception 'order status and rider assignment fields must be changed through backend handlers';
  end if;

  return new;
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
  v_active_job_count integer;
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

  select count(*)::integer
  into v_active_job_count
  from public.orders
  where rider_profile_id = p_rider_profile_id
    and status in ('rider_assigned', 'picked_up', 'in_transit');

  if v_active_job_count >= 5 then
    raise exception 'You already have 5 active jobs. Complete one before accepting another.';
  end if;

  perform set_config('chopbox.order_transition_context', 'claim_order_as_rider', true);

  update public.orders
  set
    rider_profile_id = p_rider_profile_id,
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
      || jsonb_build_object(
        'assigned_rider_profile_id', p_rider_profile_id,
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
    'active_jobs_after_claim', v_active_job_count + 1
  );
end;
$$;

commit;
