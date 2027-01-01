-- After 5 wrong delivery PINs the order locks and is flagged for admin help.
alter table public.order_delivery_pins
  add column failed_attempts integer not null default 0,
  add column locked_at timestamptz;

-- Records a wrong PIN. Returns instead of raising so the count is not rolled back.
create function public._record_wrong_delivery_pin(
  p_order public.orders,
  p_actor_profile_id uuid,
  p_actor_role public.profile_role
)
returns jsonb
language plpgsql
as $$
declare
  c_max_attempts constant integer := 5;
  v_attempts integer;
  v_left integer;
  v_note text := 'Delivery PIN locked after 5 wrong attempts. Check with the student and rider before completing this delivery.';
  v_admin record;
begin
  update public.order_delivery_pins
  set
    failed_attempts = failed_attempts + 1,
    locked_at = case when failed_attempts + 1 >= c_max_attempts then timezone('utc', now()) end
  where order_id = p_order.id
  returning failed_attempts into v_attempts;

  v_left := greatest(c_max_attempts - v_attempts, 0);

  if v_left = 0 then
    update public.orders
    set
      needs_admin_attention = true,
      admin_attention_note = v_note,
      admin_attention_flagged_at = timezone('utc', now())
    where id = p_order.id;

    insert into public.order_events (
      order_id, event_type, actor_profile_id, actor_role, from_status, to_status, metadata
    )
    values (
      p_order.id, 'attention_flagged', p_actor_profile_id, p_actor_role, p_order.status, p_order.status,
      jsonb_build_object('reason', 'delivery_pin_locked', 'failed_attempts', v_attempts)
    );

    for v_admin in select id from public.profiles where role in ('admin', 'super_admin') loop
      perform public.create_notification(
        p_profile_id => v_admin.id,
        p_title => 'Delivery PIN locked',
        p_body => format('Order %s was locked after 5 wrong delivery PIN attempts and needs your help.', p_order.id),
        p_category => 'order_issue',
        p_order_id => p_order.id
      );
    end loop;
  end if;

  return jsonb_build_object(
    'order_id', p_order.id,
    'pin_rejected', true,
    'locked', v_left = 0,
    'attempts_left', v_left,
    'message', case
      when v_left = 0 then 'Too many wrong PINs. This order is locked and an admin has been asked to help.'
      when v_left = 1 then 'Wrong delivery PIN. 1 try left before this order is locked.'
      else format('Wrong delivery PIN. %s tries left before this order is locked.', v_left)
    end
  );
end;
$$;

-- Patch the existing functions in place; abort if an expected line is missing.
do $patch$
declare
  v_def text;
  v_change text[];
  v_changes text[][];
begin
  v_def := pg_get_functiondef('public.confirm_order_delivery_with_pin(uuid,uuid,text,text,jsonb)'::regprocedure);
  v_changes := array[
    array[
      E'  v_delivery_pin_hash text;\n',
      E'  v_delivery_pin_hash text;\n  v_delivery_pin_locked_at timestamptz;\n'
    ],
    array[
      E'  if v_actor.role <> ''admin'' then\n',
      E'  if v_actor.role not in (''admin'', ''super_admin'') then\n'
    ],
    array[
      E'  select pin_hash\n  into v_delivery_pin_hash\n',
      E'  select pin_hash, locked_at\n  into v_delivery_pin_hash, v_delivery_pin_locked_at\n'
    ],
    array[
      E'  if v_order.delivery_pin_used_at is not null then\n',
      E'  if v_delivery_pin_locked_at is not null and v_actor.role not in (''admin'', ''super_admin'') then\n    raise exception ''Too many wrong PINs. This order is locked and an admin has been asked to help.'';\n  end if;\n\n  if v_order.delivery_pin_used_at is not null then\n'
    ],
    array[
      E'<> v_delivery_pin_hash then\n',
      E'<> v_delivery_pin_hash then\n    if v_actor.role not in (''admin'', ''super_admin'') then\n      return public._record_wrong_delivery_pin(v_order, p_actor_profile_id, v_actor.role);\n    end if;\n\n'
    ]
  ];
  foreach v_change slice 1 in array v_changes loop
    if (length(v_def) - length(replace(v_def, v_change[1], ''))) <> length(v_change[1]) then
      raise exception 'expected exactly one match for: %', v_change[1];
    end if;
    v_def := replace(v_def, v_change[1], v_change[2]);
  end loop;
  execute v_def;

  -- Lets a super admin resolve a locked order, as an admin already can.
  v_def := pg_get_functiondef('public._assert_order_transition_actor_scope(public.orders,uuid,public.profile_role,public.order_status)'::regprocedure);
  if (length(v_def) - length(replace(v_def, 'if p_actor_role = ''admin'' then', ''))) <> length('if p_actor_role = ''admin'' then') then
    raise exception 'expected exactly one admin check in _assert_order_transition_actor_scope';
  end if;
  execute replace(v_def, 'if p_actor_role = ''admin'' then', 'if p_actor_role in (''admin'', ''super_admin'') then');
end;
$patch$;
