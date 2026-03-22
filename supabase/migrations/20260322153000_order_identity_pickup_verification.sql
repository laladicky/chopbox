begin;

create sequence if not exists public.order_code_seq;

create or replace function public.next_order_code()
returns text
language plpgsql
as $$
declare
  v_code text;
begin
  loop
    v_code := 'CBX-' || lpad(nextval('public.order_code_seq')::text, 6, '0');
    exit when not exists (
      select 1
      from public.orders
      where order_code = v_code
    );
  end loop;

  return v_code;
end;
$$;

alter table public.orders
  add column if not exists order_code text,
  add column if not exists rider_username text;

do $$
declare
  v_max_order_code bigint;
begin
  select coalesce(max((regexp_match(order_code, '^CBX-(\d+)$'))[1]::bigint), 0)
  into v_max_order_code
  from public.orders
  where order_code ~ '^CBX-(\d+)$';

  if v_max_order_code > 0 then
    perform setval('public.order_code_seq', v_max_order_code, true);
  else
    perform setval('public.order_code_seq', 1, false);
  end if;
end;
$$;

update public.orders
set order_code = public.next_order_code()
where order_code is null;

update public.orders o
set rider_username = nullif(btrim(coalesce(p.username, '')), '')
from public.profiles p
where o.rider_profile_id = p.id
  and (
    o.rider_username is null
    or btrim(o.rider_username) = ''
  );

alter table public.orders
  alter column order_code set default public.next_order_code(),
  alter column order_code set not null;

alter table public.orders
  drop constraint if exists orders_order_code_format;

alter table public.orders
  add constraint orders_order_code_format
    check (order_code ~ '^CBX-[0-9]{6}$');

create unique index if not exists uq_orders_order_code
on public.orders (order_code);

create or replace function public.short_order_code(p_order_id uuid)
returns text
language plpgsql
stable
as $$
declare
  v_order_code text;
begin
  select o.order_code
  into v_order_code
  from public.orders o
  where o.id = p_order_id;

  if v_order_code is not null then
    return v_order_code;
  end if;

  return upper(substr(replace(p_order_id::text, '-', ''), 1, 8));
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
    or new.rider_profile_id is distinct from old.rider_profile_id
    or new.placed_at is distinct from old.placed_at
    or new.accepted_at is distinct from old.accepted_at
    or new.ready_at is distinct from old.ready_at
    or new.picked_up_at is distinct from old.picked_up_at
    or new.delivered_at is distinct from old.delivered_at
    or new.cancelled_at is distinct from old.cancelled_at
    or new.rejected_at is distinct from old.rejected_at
    or new.delivery_pin_hash is distinct from old.delivery_pin_hash
    or new.delivery_pin_plaintext is distinct from old.delivery_pin_plaintext
    or new.delivery_pin_expires_at is distinct from old.delivery_pin_expires_at
    or new.delivery_pin_used_at is distinct from old.delivery_pin_used_at
    or new.gross_order_amount is distinct from old.gross_order_amount
    or new.platform_fee_amount is distinct from old.platform_fee_amount
    or new.vendor_net_amount is distinct from old.vendor_net_amount
    or new.platform_fee_rate is distinct from old.platform_fee_rate
    or new.rider_earning_amount is distinct from old.rider_earning_amount
    or new.rider_earning_currency is distinct from old.rider_earning_currency
    or new.rider_earning_status is distinct from old.rider_earning_status
    or new.rider_earned_at is distinct from old.rider_earned_at
    or new.settlement_locked is distinct from old.settlement_locked
  ) and v_context not in (
    'transition_order_status',
    'assign_rider_to_order',
    'confirm_order_pickup_with_code',
    'confirm_order_delivery_with_pin',
    'claim_order_as_rider',
    'initialize_order_settlement',
    'mark_order_earnings_available',
    'admin_mark_payout_paid'
  ) then
    raise exception 'order status, rider assignment, delivery confirmation, and settlement fields must be changed through backend handlers';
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
  v_rider_state public.riders%rowtype;
  v_active_job_count integer;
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
  v_rider_username text;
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
    'rider_username', v_rider_username
  );
end;
$$;

create or replace function public.admin_release_rider_claim(
  p_order_id uuid,
  p_actor_profile_id uuid,
  p_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_order public.orders%rowtype;
  v_note text;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can release rider claims';
  end if;

  select *
  into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'order not found: %', p_order_id;
  end if;

  if v_order.status <> 'rider_assigned' then
    raise exception 'rider claim can only be released while order % is rider_assigned; current status is %', p_order_id, v_order.status;
  end if;

  if v_order.rider_profile_id is null then
    raise exception 'order % does not have a rider claim to release', p_order_id;
  end if;

  v_note := nullif(btrim(coalesce(p_note, '')), '');

  perform set_config('chopbox.order_transition_context', 'assign_rider_to_order', true);

  update public.orders
  set
    rider_profile_id = null,
    rider_username = null,
    status = 'ready_for_pickup',
    needs_admin_attention = true,
    admin_attention_note = coalesce(v_note, 'Rider claim released by admin'),
    admin_attention_flagged_at = timezone('utc', now())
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
    'rider_claim_released',
    p_actor_profile_id,
    v_actor.role,
    'rider_assigned',
    'ready_for_pickup',
    jsonb_build_object(
      'previous_rider_profile_id', v_order.rider_profile_id,
      'previous_rider_username', v_order.rider_username,
      'admin_note', v_note
    )
  );

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'order_admin_action',
    p_target_table => 'orders',
    p_target_id => p_order_id,
    p_order_id => p_order_id,
    p_metadata => jsonb_build_object(
      'admin_action', 'release_rider_claim',
      'order_id', p_order_id,
      'note', v_note,
      'old_status', 'rider_assigned',
      'new_status', 'ready_for_pickup',
      'previous_rider_profile_id', v_order.rider_profile_id,
      'previous_rider_username', v_order.rider_username
    )
  );

  return jsonb_build_object(
    'order_id', p_order_id,
    'from_status', 'rider_assigned',
    'to_status', 'ready_for_pickup'
  );
end;
$$;

create or replace function public.confirm_order_pickup_with_code(
  p_order_id uuid,
  p_actor_profile_id uuid,
  p_order_code text,
  p_note text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
as $$
declare
  v_order public.orders%rowtype;
  v_actor public.profiles%rowtype;
  v_expected_code text;
  v_provided_code text := upper(btrim(coalesce(p_order_code, '')));
begin
  if v_provided_code = '' then
    raise exception 'order_code is required';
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
      raise exception 'only the assigned rider can confirm pickup for order %', p_order_id;
    end if;
  end if;

  if v_order.status <> 'rider_assigned' then
    raise exception 'order % must be rider_assigned before pickup can be confirmed; current status is %', p_order_id, v_order.status;
  end if;

  v_expected_code := upper(coalesce(v_order.order_code, ''));

  if v_expected_code = '' then
    raise exception 'order % does not have an operational order code', p_order_id;
  end if;

  if v_provided_code <> v_expected_code then
    raise exception 'order code is incorrect for order %', p_order_id;
  end if;

  perform set_config('chopbox.order_transition_context', 'confirm_order_pickup_with_code', true);

  update public.orders
  set
    status = 'picked_up',
    picked_up_at = coalesce(picked_up_at, timezone('utc', now()))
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
    'picked_up',
    p_actor_profile_id,
    v_actor.role,
    v_order.status,
    'picked_up',
    coalesce(p_metadata, '{}'::jsonb)
      || jsonb_build_object(
        'pickup_code_verified', true,
        'verified_order_code', v_order.order_code
      )
      || case
        when p_note is null then '{}'::jsonb
        else jsonb_build_object('note', p_note)
      end
  );

  perform public.create_notification(
    p_profile_id => v_order.student_profile_id,
    p_title => 'Order picked up',
    p_body => format('Your order %s has been picked up and is on the way.', public.short_order_code(v_order.id)),
    p_category => 'order',
    p_order_id => v_order.id
  );

  return jsonb_build_object(
    'order_id', p_order_id,
    'order_code', v_order.order_code,
    'from_status', v_order.status,
    'to_status', 'picked_up',
    'actor_profile_id', p_actor_profile_id,
    'actor_role', v_actor.role,
    'pickup_code_verified', true
  );
end;
$$;

commit;
