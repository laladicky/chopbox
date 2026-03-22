begin;

alter table public.orders
add column if not exists student_username text;

update public.orders o
set student_username = p.username
from public.profiles p
where p.id = o.student_profile_id
  and o.student_username is distinct from p.username;

drop function if exists public.place_order(uuid, uuid, jsonb, numeric, timestamptz, text, text, jsonb);

create or replace function public.place_order(
  p_student_profile_id uuid,
  p_vendor_profile_id uuid,
  p_items jsonb,
  p_delivery_fee_mc numeric(14,2) default 0,
  p_scheduled_for timestamptz default null,
  p_delivery_location text default null,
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
  v_delivery_location text := nullif(btrim(coalesce(p_delivery_location, '')), '');
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'items must be a non-empty array';
  end if;

  if p_delivery_fee_mc is null or p_delivery_fee_mc < 0 then
    raise exception 'delivery_fee_mc must be 0 or greater';
  end if;

  if v_delivery_location is null then
    raise exception 'delivery_location is required';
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
    scheduled_for,
    delivery_location,
    student_username
  )
  values (
    p_student_profile_id,
    p_vendor_profile_id,
    v_subtotal_mc,
    p_delivery_fee_mc,
    v_subtotal_mc + p_delivery_fee_mc,
    p_scheduled_for,
    v_delivery_location,
    nullif(btrim(coalesce(v_student.username, '')), '')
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
      || jsonb_build_object(
        'source', 'place_order',
        'item_count', v_total_quantity,
        'delivery_location', v_delivery_location,
        'student_username', v_order.student_username
      )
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
      || jsonb_build_object(
        'item_count', v_total_quantity,
        'delivery_location', v_delivery_location,
        'student_username', v_order.student_username
      )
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
      when p_scheduled_for is null then format('A new order %s is waiting for review.', v_order.id)
      else format('A new scheduled order %s was placed for %s.', v_order.id, p_scheduled_for)
    end,
    p_category => 'order',
    p_order_id => v_order.id
  );

  return jsonb_build_object(
    'order_id', v_order.id,
    'status', v_order.status,
    'total_amount_mc', v_order.total_amount_mc,
    'scheduled_for', v_order.scheduled_for,
    'delivery_location', v_order.delivery_location,
    'student_username', v_order.student_username
  );
end;
$$;

commit;
