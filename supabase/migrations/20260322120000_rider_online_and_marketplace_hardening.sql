begin;

alter table public.riders
  add column if not exists is_online boolean not null default false;

create or replace function public.set_rider_online_state(
  p_rider_profile_id uuid,
  p_is_online boolean
)
returns jsonb
language plpgsql
as $$
declare
  v_profile public.profiles%rowtype;
  v_rider public.riders%rowtype;
begin
  select *
  into v_profile
  from public.profiles
  where id = p_rider_profile_id;

  if not found then
    raise exception 'rider profile not found: %', p_rider_profile_id;
  end if;

  if v_profile.role <> 'rider' then
    raise exception 'only riders can change online state';
  end if;

  select *
  into v_rider
  from public.riders
  where profile_id = p_rider_profile_id
  for update;

  if not found then
    raise exception 'rider record not found: %', p_rider_profile_id;
  end if;

  if p_is_online and not v_rider.is_verified then
    if v_rider.rejected_at is not null then
      raise exception 'Your rider verification was rejected.';
    end if;

    raise exception 'Your rider verification is still pending.';
  end if;

  update public.riders
  set
    is_online = p_is_online,
    updated_at = timezone('utc', now())
  where profile_id = p_rider_profile_id;

  return jsonb_build_object(
    'profile_id', p_rider_profile_id,
    'is_online', p_is_online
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

  perform set_config('chopbox.order_transition_context', 'assign_rider_to_order', true);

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
    p_actor_profile_id,
    v_actor.role,
    v_order.status,
    'rider_assigned',
    coalesce(p_metadata, '{}'::jsonb)
      || jsonb_build_object(
        'assigned_rider_profile_id', p_rider_profile_id,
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
    'rider_profile_id', p_rider_profile_id
  );
end;
$$;

create or replace function public.admin_set_rider_verification(
  p_rider_profile_id uuid,
  p_actor_profile_id uuid,
  p_is_verified boolean,
  p_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_rider public.riders%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_action text;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can review riders';
  end if;

  select *
  into v_rider
  from public.riders
  where profile_id = p_rider_profile_id
  for update;

  if not found then
    raise exception 'rider record not found: %', p_rider_profile_id;
  end if;

  update public.riders
  set
    is_verified = p_is_verified,
    is_online = case when p_is_verified then is_online else false end,
    verified_at = case
      when p_is_verified then coalesce(v_rider.verified_at, timezone('utc', now()))
      else null
    end,
    rejected_at = case
      when p_is_verified then null
      else timezone('utc', now())
    end,
    review_note = v_note,
    updated_at = timezone('utc', now())
  where profile_id = p_rider_profile_id;

  v_action := case when p_is_verified then 'verify_rider' else 'reject_rider' end;

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'order_admin_action',
    p_target_table => 'riders',
    p_target_id => p_rider_profile_id,
    p_metadata => jsonb_build_object(
      'admin_action', v_action,
      'rider_profile_id', p_rider_profile_id,
      'previous_is_verified', v_rider.is_verified,
      'new_is_verified', p_is_verified,
      'note', v_note,
      'previous_rejected_at', v_rider.rejected_at,
      'new_rejected_at', case when p_is_verified then null else timezone('utc', now()) end,
      'new_is_online', case when p_is_verified then v_rider.is_online else false end
    )
  );

  return jsonb_build_object(
    'profile_id', p_rider_profile_id,
    'is_verified', p_is_verified,
    'status', case when p_is_verified then 'approved' else 'rejected' end
  );
end;
$$;

commit;
