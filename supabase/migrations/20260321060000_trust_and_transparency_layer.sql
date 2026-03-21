begin;

create or replace function public.short_order_code(p_order_id uuid)
returns text
language sql
immutable
as $$
  select case
    when p_order_id is null then null
    else upper(left(replace(p_order_id::text, '-', ''), 8))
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
  v_body text := coalesce(p_body, '');
  v_short_code text := public.short_order_code(p_order_id);
begin
  if p_order_id is not null then
    v_body := replace(v_body, p_order_id::text, coalesce(v_short_code, p_order_id::text));
  end if;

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
    v_body,
    p_category
  )
  returning id into v_notification_id;

  return v_notification_id;
end;
$$;

create or replace function public.mark_order_earnings_available(
  p_order_id uuid,
  p_actor_profile_id uuid
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_order public.orders%rowtype;
  v_vendor_updated integer := 0;
  v_rider_updated integer := 0;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can mark earnings available for order %', p_order_id;
  end if;

  select *
  into v_order
  from public.orders
  where id = p_order_id;

  if not found then
    raise exception 'order not found: %', p_order_id;
  end if;

  if v_order.status <> 'delivered' then
    raise exception 'earnings can only be marked available for delivered orders; order % is currently %', p_order_id, v_order.status;
  end if;

  update public.vendor_earnings
  set
    settlement_status = 'available',
    available_at = coalesce(available_at, timezone('utc', now()))
  where order_id = p_order_id
    and settlement_status = 'pending';

  get diagnostics v_vendor_updated = row_count;

  update public.rider_earnings
  set
    settlement_status = 'available',
    available_at = coalesce(available_at, timezone('utc', now()))
  where order_id = p_order_id
    and settlement_status = 'pending';

  get diagnostics v_rider_updated = row_count;

  if v_rider_updated > 0 and v_order.rider_profile_id is not null then
    perform public.create_notification(
      p_profile_id => v_order.rider_profile_id,
      p_title => 'Earnings available',
      p_body => format(
        'Your earnings for order %s are now available for payout requests.',
        public.short_order_code(v_order.id)
      ),
      p_category => 'earnings',
      p_order_id => v_order.id
    );
  end if;

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'earnings_marked_available',
    p_target_table => 'orders',
    p_target_id => p_order_id,
    p_order_id => p_order_id,
    p_metadata => jsonb_build_object(
      'order_status', v_order.status,
      'vendor_profile_id', v_order.vendor_profile_id,
      'rider_profile_id', v_order.rider_profile_id,
      'vendor_earnings_marked_available', v_vendor_updated,
      'rider_earnings_marked_available', v_rider_updated
    )
  );

  return jsonb_build_object(
    'order_id', p_order_id,
    'vendor_earnings_marked_available', v_vendor_updated,
    'rider_earnings_marked_available', v_rider_updated
  );
end;
$$;

commit;
