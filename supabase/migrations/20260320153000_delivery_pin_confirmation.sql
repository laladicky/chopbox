begin;

create extension if not exists pgcrypto;

alter type public.order_event_type add value if not exists 'pin_generated';
alter type public.order_event_type add value if not exists 'delivery_confirmed';

alter table public.orders
  add column if not exists delivery_pin_hash text,
  add column if not exists delivery_pin_expires_at timestamptz,
  add column if not exists delivery_pin_used_at timestamptz;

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
    or new.delivery_pin_expires_at is distinct from old.delivery_pin_expires_at
    or new.delivery_pin_used_at is distinct from old.delivery_pin_used_at
  ) and v_context not in ('transition_order_status', 'assign_rider_to_order', 'confirm_order_delivery_with_pin') then
    raise exception 'order status, rider assignment, and delivery confirmation fields must be changed through backend handlers';
  end if;

  return new;
end;
$$;

create or replace function public._generate_delivery_pin()
returns text
language sql
volatile
as $$
  select lpad(((floor(random() * 1000000))::int)::text, 6, '0')
$$;

create or replace function public._hash_delivery_pin(
  p_pin text
)
returns text
language sql
immutable
as $$
  select encode(extensions.digest(p_pin, 'sha256'), 'hex')
$$;

create or replace function public.transition_order_status(
  p_order_id uuid,
  p_actor_profile_id uuid,
  p_next_status public.order_status,
  p_note text default null,
  p_reason text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
as $$
declare
  v_order public.orders%rowtype;
  v_actor public.profiles%rowtype;
  v_event_type public.order_event_type;
  v_student_wallet_account_id uuid;
  v_reserved_amount_mc numeric(14,2);
  v_delivery_pin text;
  v_delivery_pin_expires_at timestamptz;
  v_result jsonb;
begin
  if p_next_status = 'rider_assigned' then
    raise exception 'rider_assigned must be reached through assign_rider_to_order';
  end if;

  if p_next_status = 'delivered' then
    raise exception 'delivered must be reached through confirm_order_delivery_with_pin';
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

  if v_order.status = p_next_status then
    raise exception 'order % is already in status %', p_order_id, p_next_status;
  end if;

  perform public._assert_order_transition_allowed(v_order.status, p_next_status);
  perform public._assert_order_transition_actor_scope(v_order, p_actor_profile_id, v_actor.role, p_next_status);

  if p_next_status = 'in_transit' then
    if v_order.status <> 'picked_up' then
      raise exception 'delivery PIN can only be generated when order % moves from picked_up to in_transit', p_order_id;
    end if;

    if v_order.delivery_pin_hash is not null
      or v_order.delivery_pin_expires_at is not null
      or v_order.delivery_pin_used_at is not null then
      raise exception 'delivery PIN has already been generated for order % and regeneration is not allowed', p_order_id;
    end if;

    v_delivery_pin := public._generate_delivery_pin();
    v_delivery_pin_expires_at := timezone('utc', now()) + interval '30 minutes';
  end if;

  perform set_config('chopbox.order_transition_context', 'transition_order_status', true);

  update public.orders
  set
    status = p_next_status,
    accepted_at = case when p_next_status = 'accepted' and accepted_at is null then timezone('utc', now()) else accepted_at end,
    ready_at = case when p_next_status = 'ready_for_pickup' and ready_at is null then timezone('utc', now()) else ready_at end,
    picked_up_at = case when p_next_status = 'picked_up' and picked_up_at is null then timezone('utc', now()) else picked_up_at end,
    delivered_at = delivered_at,
    cancelled_at = case when p_next_status = 'cancelled' and cancelled_at is null then timezone('utc', now()) else cancelled_at end,
    rejected_at = case when p_next_status = 'rejected' and rejected_at is null then timezone('utc', now()) else rejected_at end,
    delivery_pin_hash = case
      when p_next_status = 'in_transit' then public._hash_delivery_pin(v_delivery_pin)
      when p_next_status in ('cancelled', 'rejected', 'delivery_failed') then null
      else delivery_pin_hash
    end,
    delivery_pin_expires_at = case
      when p_next_status = 'in_transit' then v_delivery_pin_expires_at
      when p_next_status in ('cancelled', 'rejected', 'delivery_failed') then null
      else delivery_pin_expires_at
    end,
    delivery_pin_used_at = case
      when p_next_status = 'in_transit' then null
      when p_next_status in ('cancelled', 'rejected', 'delivery_failed') then null
      else delivery_pin_used_at
    end
  where id = p_order_id;

  select wa.id
  into v_student_wallet_account_id
  from public.wallet_accounts wa
  where wa.profile_id = v_order.student_profile_id;

  if v_student_wallet_account_id is not null then
    v_reserved_amount_mc := public._order_reserved_amount_mc(v_student_wallet_account_id, v_order.id);

    if v_reserved_amount_mc is not null
      and not public._order_wallet_flow_completed(v_student_wallet_account_id, v_order.id) then
      if p_next_status in ('cancelled', 'rejected') then
        perform public.release_order_credits(
          p_wallet_account_id => v_student_wallet_account_id,
          p_order_id => v_order.id,
          p_amount_mc => v_reserved_amount_mc,
          p_description => 'Order credits released by order state machine',
          p_metadata => coalesce(p_metadata, '{}'::jsonb)
        );
      end if;
    end if;
  end if;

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
    coalesce(p_metadata, '{}'::jsonb)
      || case
        when p_note is null then '{}'::jsonb
        else jsonb_build_object('note', p_note)
      end
      || case
        when p_next_status in ('cancelled', 'rejected', 'delivery_failed') and p_reason is not null
          then jsonb_build_object('reason', p_reason)
        else '{}'::jsonb
      end
  );

  if p_next_status = 'in_transit' then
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
      'pin_generated',
      p_actor_profile_id,
      v_actor.role,
      'in_transit',
      'in_transit',
      coalesce(p_metadata, '{}'::jsonb)
        || jsonb_build_object('delivery_pin_expires_at', v_delivery_pin_expires_at)
    );
  end if;

  v_result := jsonb_build_object(
    'order_id', p_order_id,
    'from_status', v_order.status,
    'to_status', p_next_status,
    'actor_profile_id', p_actor_profile_id,
    'actor_role', v_actor.role
  );

  if p_next_status = 'in_transit' then
    v_result := v_result || jsonb_build_object(
      'delivery_pin', v_delivery_pin,
      'delivery_pin_expires_at', v_delivery_pin_expires_at
    );
  end if;

  return v_result;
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
    'actor_role', v_actor.role
  );
end;
$$;

commit;
