begin;

create or replace function public._order_transition_event_type(
  p_to_status public.order_status
)
returns public.order_event_type
language plpgsql
immutable
as $$
begin
  return case p_to_status
    when 'accepted' then 'accepted'
    when 'rejected' then 'rejected'
    when 'ready_for_pickup' then 'ready'
    when 'picked_up' then 'picked_up'
    when 'delivered' then 'delivered'
    when 'cancelled' then 'cancelled'
    else 'status_changed'
  end;
end;
$$;

create or replace function public._assert_order_transition_allowed(
  p_current_status public.order_status,
  p_next_status public.order_status
)
returns void
language plpgsql
immutable
as $$
begin
  if p_current_status = 'pending' and p_next_status in ('accepted', 'rejected', 'cancelled') then
    return;
  end if;

  if p_current_status = 'accepted' and p_next_status in ('preparing', 'cancelled') then
    return;
  end if;

  if p_current_status = 'preparing' and p_next_status in ('ready_for_pickup', 'cancelled') then
    return;
  end if;

  if p_current_status = 'ready_for_pickup' and p_next_status in ('picked_up', 'cancelled') then
    return;
  end if;

  if p_current_status = 'picked_up' and p_next_status = 'delivered' then
    return;
  end if;

  raise exception 'transition from % to % is not allowed', p_current_status, p_next_status;
end;
$$;

create or replace function public._assert_order_transition_actor_scope(
  p_order public.orders,
  p_actor_profile_id uuid,
  p_actor_role public.profile_role,
  p_next_status public.order_status
)
returns void
language plpgsql
stable
as $$
begin
  if p_actor_role = 'admin' then
    return;
  end if;

  if p_next_status in ('accepted', 'rejected', 'preparing', 'ready_for_pickup') then
    if p_actor_role <> 'vendor' or p_order.vendor_profile_id <> p_actor_profile_id then
      raise exception 'only the assigned vendor can move order % to %', p_order.id, p_next_status;
    end if;
    return;
  end if;

  if p_next_status = 'picked_up' then
    if p_actor_role <> 'rider' or p_order.rider_profile_id is distinct from p_actor_profile_id then
      raise exception 'only the assigned rider can pick up order %', p_order.id;
    end if;
    return;
  end if;

  if p_next_status = 'delivered' then
    if p_actor_role <> 'rider' or p_order.rider_profile_id is distinct from p_actor_profile_id then
      raise exception 'only the assigned rider can deliver order %', p_order.id;
    end if;
    return;
  end if;

  if p_next_status = 'cancelled' then
    if p_order.status = 'pending' then
      if (p_actor_role = 'student' and p_order.student_profile_id = p_actor_profile_id)
        or (p_actor_role = 'vendor' and p_order.vendor_profile_id = p_actor_profile_id) then
        return;
      end if;
      raise exception 'only the student or vendor on order % can cancel it while pending', p_order.id;
    end if;

    if p_order.status in ('accepted', 'preparing', 'ready_for_pickup') then
      if p_actor_role = 'vendor' and p_order.vendor_profile_id = p_actor_profile_id then
        return;
      end if;
      raise exception 'only the vendor on order % can cancel it from status %', p_order.id, p_order.status;
    end if;
  end if;

  raise exception 'actor role % is not allowed to move order % to %', p_actor_role, p_order.id, p_next_status;
end;
$$;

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
    or new.accepted_at is distinct from old.accepted_at
    or new.ready_at is distinct from old.ready_at
    or new.picked_up_at is distinct from old.picked_up_at
    or new.delivered_at is distinct from old.delivered_at
    or new.cancelled_at is distinct from old.cancelled_at
    or new.rejected_at is distinct from old.rejected_at
  ) and v_context <> 'transition_order_status' then
    raise exception 'order status fields must be changed through the backend transition handler';
  end if;

  return new;
end;
$$;

drop trigger if exists block_direct_order_status_update on public.orders;

create trigger block_direct_order_status_update
before update on public.orders
for each row
execute function public._block_direct_order_status_update();

create or replace function public.transition_order_status(
  p_order_id uuid,
  p_actor_profile_id uuid,
  p_next_status public.order_status,
  p_note text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
as $$
declare
  v_order public.orders%rowtype;
  v_actor public.profiles%rowtype;
  v_event_type public.order_event_type;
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

  if v_order.status = p_next_status then
    raise exception 'order % is already in status %', p_order_id, p_next_status;
  end if;

  perform public._assert_order_transition_allowed(v_order.status, p_next_status);
  perform public._assert_order_transition_actor_scope(v_order, p_actor_profile_id, v_actor.role, p_next_status);

  perform set_config('chopbox.order_transition_context', 'transition_order_status', true);

  update public.orders
  set
    status = p_next_status,
    accepted_at = case when p_next_status = 'accepted' and accepted_at is null then timezone('utc', now()) else accepted_at end,
    ready_at = case when p_next_status = 'ready_for_pickup' and ready_at is null then timezone('utc', now()) else ready_at end,
    picked_up_at = case when p_next_status = 'picked_up' and picked_up_at is null then timezone('utc', now()) else picked_up_at end,
    delivered_at = case when p_next_status = 'delivered' and delivered_at is null then timezone('utc', now()) else delivered_at end,
    cancelled_at = case when p_next_status = 'cancelled' and cancelled_at is null then timezone('utc', now()) else cancelled_at end,
    rejected_at = case when p_next_status = 'rejected' and rejected_at is null then timezone('utc', now()) else rejected_at end
  where id = p_order_id;

  v_event_type := public._order_transition_event_type(p_next_status);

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
    v_event_type,
    p_actor_profile_id,
    v_actor.role,
    v_order.status,
    p_next_status,
    coalesce(p_metadata, '{}'::jsonb) || case
      when p_note is null then '{}'::jsonb
      else jsonb_build_object('note', p_note)
    end
  );

  return jsonb_build_object(
    'order_id', p_order_id,
    'from_status', v_order.status,
    'to_status', p_next_status,
    'actor_profile_id', p_actor_profile_id,
    'actor_role', v_actor.role
  );
end;
$$;

commit;
