begin;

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

commit;
