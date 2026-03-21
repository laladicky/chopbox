begin;

create or replace function public._create_order_earnings(
  p_order_id uuid
)
returns void
language plpgsql
as $$
declare
  v_order public.orders%rowtype;
begin
  select *
  into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'order not found: %', p_order_id;
  end if;

  if v_order.status <> 'delivered' then
    raise exception 'earnings can only be created for delivered orders; order % is currently %', p_order_id, v_order.status;
  end if;

  insert into public.vendor_earnings (
    order_id,
    vendor_profile_id,
    gross_amount_mc,
    commission_mc,
    net_amount_mc,
    settlement_status,
    available_at
  )
  values (
    v_order.id,
    v_order.vendor_profile_id,
    v_order.subtotal_mc,
    0,
    v_order.subtotal_mc,
    'pending',
    null
  )
  on conflict (order_id) do nothing;

  if v_order.rider_profile_id is not null and v_order.delivery_fee_mc > 0 then
    insert into public.rider_earnings (
      order_id,
      rider_profile_id,
      gross_amount_mc,
      commission_mc,
      net_amount_mc,
      settlement_status,
      available_at
    )
    values (
      v_order.id,
      v_order.rider_profile_id,
      v_order.delivery_fee_mc,
      0,
      v_order.delivery_fee_mc,
      'pending',
      null
    )
    on conflict (order_id) do nothing;
  end if;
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

  return jsonb_build_object(
    'order_id', p_order_id,
    'vendor_earnings_marked_available', v_vendor_updated,
    'rider_earnings_marked_available', v_rider_updated
  );
end;
$$;

create index if not exists idx_vendor_earnings_order_id on public.vendor_earnings (order_id);
create index if not exists idx_rider_earnings_order_id on public.rider_earnings (order_id);

commit;
