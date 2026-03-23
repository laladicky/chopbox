begin;

create or replace function public.admin_set_vendor_capacity(
  p_vendor_profile_id uuid,
  p_actor_profile_id uuid,
  p_max_active_orders integer
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_vendor public.vendors%rowtype;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can update vendor capacity';
  end if;

  if p_max_active_orders is null or p_max_active_orders < 2 or p_max_active_orders > 20 then
    raise exception 'Vendor active order cap must be between 2 and 20.';
  end if;

  select *
  into v_vendor
  from public.vendors
  where profile_id = p_vendor_profile_id
  for update;

  if not found then
    raise exception 'vendor record not found: %', p_vendor_profile_id;
  end if;

  if v_vendor.max_active_orders = p_max_active_orders then
    return jsonb_build_object(
      'profile_id', p_vendor_profile_id,
      'max_active_orders', v_vendor.max_active_orders,
      'updated', false
    );
  end if;

  update public.vendors
  set
    max_active_orders = p_max_active_orders,
    updated_at = timezone('utc', now())
  where profile_id = p_vendor_profile_id;

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'order_admin_action',
    p_target_table => 'vendors',
    p_target_id => p_vendor_profile_id,
    p_metadata => jsonb_build_object(
      'admin_action', 'set_vendor_capacity',
      'vendor_profile_id', p_vendor_profile_id,
      'previous_max_active_orders', v_vendor.max_active_orders,
      'new_max_active_orders', p_max_active_orders
    )
  );

  return jsonb_build_object(
    'profile_id', p_vendor_profile_id,
    'max_active_orders', p_max_active_orders,
    'previous_max_active_orders', v_vendor.max_active_orders,
    'updated', true
  );
end;
$$;

create or replace function public.admin_set_rider_capacity(
  p_rider_profile_id uuid,
  p_actor_profile_id uuid,
  p_max_active_orders integer
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_rider public.riders%rowtype;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can update rider capacity';
  end if;

  if p_max_active_orders is null or p_max_active_orders < 1 or p_max_active_orders > 2 then
    raise exception 'Rider active order cap must be between 1 and 2 while max-2 batching is in effect.';
  end if;

  select *
  into v_rider
  from public.riders
  where profile_id = p_rider_profile_id
  for update;

  if not found then
    raise exception 'rider record not found: %', p_rider_profile_id;
  end if;

  if v_rider.max_active_orders = p_max_active_orders then
    return jsonb_build_object(
      'profile_id', p_rider_profile_id,
      'max_active_orders', v_rider.max_active_orders,
      'updated', false
    );
  end if;

  update public.riders
  set
    max_active_orders = p_max_active_orders,
    updated_at = timezone('utc', now())
  where profile_id = p_rider_profile_id;

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'order_admin_action',
    p_target_table => 'riders',
    p_target_id => p_rider_profile_id,
    p_metadata => jsonb_build_object(
      'admin_action', 'set_rider_capacity',
      'rider_profile_id', p_rider_profile_id,
      'previous_max_active_orders', v_rider.max_active_orders,
      'new_max_active_orders', p_max_active_orders
    )
  );

  return jsonb_build_object(
    'profile_id', p_rider_profile_id,
    'max_active_orders', p_max_active_orders,
    'previous_max_active_orders', v_rider.max_active_orders,
    'updated', true
  );
end;
$$;

commit;
