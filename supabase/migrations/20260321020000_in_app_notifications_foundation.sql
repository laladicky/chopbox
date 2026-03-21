begin;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  order_id uuid references public.orders (id) on delete cascade,
  title text not null,
  body text not null,
  category text not null default 'general',
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  constraint notifications_read_timestamp_check
    check (
      (is_read = false and read_at is null)
      or (is_read = true and read_at is not null)
    )
);

create index idx_notifications_profile_id_is_read_created_at
on public.notifications (profile_id, is_read, created_at desc);

alter table public.notifications enable row level security;
alter table public.notifications force row level security;

drop policy if exists notifications_select_own_or_admin on public.notifications;
create policy notifications_select_own_or_admin
on public.notifications
for select
using (
  profile_id = auth.uid()
  or public.is_admin()
);

drop policy if exists notifications_update_own_or_admin on public.notifications;
create policy notifications_update_own_or_admin
on public.notifications
for update
using (
  profile_id = auth.uid()
  or public.is_admin()
)
with check (
  profile_id = auth.uid()
  or public.is_admin()
);

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end
$$;

create or replace function public.create_notification(
  p_profile_id uuid,
  p_title text,
  p_body text,
  p_category text default 'general',
  p_order_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_notification_id uuid;
begin
  insert into public.notifications (
    profile_id,
    order_id,
    title,
    body,
    category
  )
  values (
    p_profile_id,
    p_order_id,
    p_title,
    p_body,
    p_category
  )
  returning id into v_notification_id;

  return v_notification_id;
end;
$$;

create or replace function public.place_order(
  p_student_profile_id uuid,
  p_vendor_profile_id uuid,
  p_items jsonb,
  p_delivery_fee_mc numeric(14,2) default 0,
  p_scheduled_for timestamptz default null,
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
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'items must be a non-empty array';
  end if;

  if p_delivery_fee_mc is null or p_delivery_fee_mc < 0 then
    raise exception 'delivery_fee_mc must be 0 or greater';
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
    scheduled_for
  )
  values (
    p_student_profile_id,
    p_vendor_profile_id,
    v_subtotal_mc,
    p_delivery_fee_mc,
    v_subtotal_mc + p_delivery_fee_mc,
    p_scheduled_for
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

  perform public.reserve_order_credits(
    p_wallet_account_id => v_wallet_account_id,
    p_order_id => v_order.id,
    p_amount_mc => v_order.total_amount_mc,
    p_description => 'Order credits reserved when student placed order',
    p_metadata => coalesce(p_metadata, '{}'::jsonb)
      || jsonb_build_object('source', 'place_order', 'item_count', v_total_quantity)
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
      || jsonb_build_object('item_count', v_total_quantity)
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
      when v_order.scheduled_for is null
        then format('Order %s has been placed and is ready for vendor review.', v_order.id)
      else format('Order %s has been scheduled for %s.', v_order.id, v_order.scheduled_for)
    end,
    p_category => 'order',
    p_order_id => v_order.id
  );

  return jsonb_build_object(
    'order_id', v_order.id,
    'student_profile_id', v_order.student_profile_id,
    'vendor_profile_id', v_order.vendor_profile_id,
    'status', v_order.status,
    'subtotal_mc', v_order.subtotal_mc,
    'delivery_fee_mc', v_order.delivery_fee_mc,
    'total_amount_mc', v_order.total_amount_mc,
    'scheduled_for', v_order.scheduled_for,
    'item_count', v_total_quantity
  );
end;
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
  v_rider record;
begin
  if p_next_status = 'rider_assigned' then
    raise exception 'rider_assigned must be reached through assign_rider_to_order';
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

  if v_order.scheduled_for is not null
    and v_order.scheduled_for > timezone('utc', now())
    and p_next_status in ('accepted', 'rejected', 'preparing', 'ready_for_pickup') then
    raise exception 'order % is scheduled for % and cannot be processed yet', p_order_id, v_order.scheduled_for;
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
      elsif p_next_status = 'delivered' then
        perform public.capture_order_credits(
          p_wallet_account_id => v_student_wallet_account_id,
          p_order_id => v_order.id,
          p_amount_mc => v_reserved_amount_mc,
          p_description => 'Order credits captured by order state machine',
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

  if p_next_status = 'accepted' then
    perform public.create_notification(
      p_profile_id => v_order.student_profile_id,
      p_title => 'Order accepted',
      p_body => format('Your order %s has been accepted by the vendor.', v_order.id),
      p_category => 'order',
      p_order_id => v_order.id
    );
  elsif p_next_status = 'picked_up' then
    perform public.create_notification(
      p_profile_id => v_order.student_profile_id,
      p_title => 'Order picked up',
      p_body => format('Your order %s has been picked up and is on the way.', v_order.id),
      p_category => 'order',
      p_order_id => v_order.id
    );
  elsif p_next_status = 'delivered' then
    perform public.create_notification(
      p_profile_id => v_order.student_profile_id,
      p_title => 'Order delivered',
      p_body => format('Your order %s has been delivered successfully.', v_order.id),
      p_category => 'order',
      p_order_id => v_order.id
    );
  elsif p_next_status = 'ready_for_pickup' then
    for v_rider in
      select p.id
      from public.profiles p
      where p.role = 'rider'
    loop
      perform public.create_notification(
        p_profile_id => v_rider.id,
        p_title => 'New available job',
        p_body => format('Order %s is ready for pickup and available to claim.', v_order.id),
        p_category => 'job',
        p_order_id => v_order.id
      );
    end loop;
  end if;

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
