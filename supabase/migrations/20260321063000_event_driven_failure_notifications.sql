begin;

create or replace function public.admin_flag_order_attention(
  p_order_id uuid,
  p_actor_profile_id uuid,
  p_needs_attention boolean default true,
  p_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_order public.orders%rowtype;
  v_note text;
  v_short_code text;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can flag orders for attention';
  end if;

  select *
  into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'order not found: %', p_order_id;
  end if;

  v_note := nullif(btrim(coalesce(p_note, '')), '');
  v_short_code := public.short_order_code(v_order.id);

  update public.orders
  set
    needs_admin_attention = p_needs_attention,
    admin_attention_note = case
      when p_needs_attention then v_note
      else null
    end,
    admin_attention_flagged_at = case
      when p_needs_attention then timezone('utc', now())
      else null
    end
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
    'attention_flagged',
    p_actor_profile_id,
    v_actor.role,
    v_order.status,
    v_order.status,
    jsonb_build_object(
      'needs_admin_attention', p_needs_attention,
      'admin_note', v_note
    )
  );

  if p_needs_attention then
    perform public.create_notification(
      p_profile_id => v_order.student_profile_id,
      p_title => 'Order issue update',
      p_body => coalesce(
        v_note,
        format('We''re having trouble finding a rider for your order %s.', v_short_code)
      ),
      p_category => 'order_issue',
      p_order_id => v_order.id
    );
  end if;

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'order_admin_action',
    p_target_table => 'orders',
    p_target_id => p_order_id,
    p_order_id => p_order_id,
    p_metadata => jsonb_build_object(
      'admin_action', 'flag_order_attention',
      'order_id', p_order_id,
      'needs_admin_attention', p_needs_attention,
      'note', v_note,
      'order_status', v_order.status
    )
  );

  return jsonb_build_object(
    'order_id', p_order_id,
    'needs_admin_attention', p_needs_attention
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
  v_short_code text;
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
  v_short_code := public.short_order_code(v_order.id);

  perform set_config('chopbox.order_transition_context', 'assign_rider_to_order', true);

  update public.orders
  set
    rider_profile_id = null,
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
      'admin_note', v_note
    )
  );

  perform public.create_notification(
    p_profile_id => v_order.student_profile_id,
    p_title => 'Delivery update',
    p_body => coalesce(
      v_note,
      format('We''re still finding a rider for your order %s. The previous assignment was released so another rider can claim it.', v_short_code)
    ),
    p_category => 'order_issue',
    p_order_id => v_order.id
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
      'previous_rider_profile_id', v_order.rider_profile_id
    )
  );

  return jsonb_build_object(
    'order_id', p_order_id,
    'from_status', 'rider_assigned',
    'to_status', 'ready_for_pickup'
  );
end;
$$;

create or replace function public.admin_cancel_stuck_order(
  p_order_id uuid,
  p_actor_profile_id uuid,
  p_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_order public.orders%rowtype;
  v_note text;
  v_result jsonb;
begin
  select *
  into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'order not found: %', p_order_id;
  end if;

  if v_order.status not in ('placed', 'accepted', 'preparing', 'ready_for_pickup', 'rider_assigned', 'delivery_failed') then
    raise exception 'admin cancellation is only allowed for stuck pre-delivery orders; order % is currently %', p_order_id, v_order.status;
  end if;

  v_note := coalesce(nullif(btrim(coalesce(p_note, '')), ''), 'Cancelled by admin due to manual intervention');

  v_result := public.transition_order_status(
    p_order_id => p_order_id,
    p_actor_profile_id => p_actor_profile_id,
    p_next_status => 'cancelled',
    p_note => v_note,
    p_reason => 'admin_manual_intervention',
    p_metadata => jsonb_build_object(
      'admin_intervention', true
    )
  );

  perform public.create_notification(
    p_profile_id => v_order.student_profile_id,
    p_title => 'Order cancelled',
    p_body => format(
      'Your order %s was cancelled by support. Reserved Meal Credits should be released back to your wallet.',
      public.short_order_code(v_order.id)
    ),
    p_category => 'order_issue',
    p_order_id => v_order.id
  );

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'order_admin_action',
    p_target_table => 'orders',
    p_target_id => p_order_id,
    p_order_id => p_order_id,
    p_metadata => jsonb_build_object(
      'admin_action', 'cancel_stuck_order',
      'order_id', p_order_id,
      'note', v_note,
      'reason', 'admin_manual_intervention',
      'old_status', v_order.status,
      'new_status', 'cancelled'
    )
  );

  return v_result;
end;
$$;

commit;
