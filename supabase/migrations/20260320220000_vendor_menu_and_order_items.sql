begin;

create table public.vendor_menu_items (
  id uuid primary key default gen_random_uuid(),
  vendor_profile_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  description text,
  price_mc numeric(14,2) not null,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint vendor_menu_items_price_mc_positive
    check (price_mc > 0)
);

create index idx_vendor_menu_items_vendor_profile_id_is_active
on public.vendor_menu_items (vendor_profile_id, is_active, name);

create trigger set_vendor_menu_items_updated_at
before update on public.vendor_menu_items
for each row
execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  menu_item_id uuid references public.vendor_menu_items (id) on delete set null,
  item_name text not null,
  unit_price_mc numeric(14,2) not null,
  quantity integer not null,
  line_total_mc numeric(14,2) not null,
  created_at timestamptz not null default timezone('utc', now()),
  constraint order_items_unit_price_mc_positive
    check (unit_price_mc > 0),
  constraint order_items_quantity_positive
    check (quantity > 0),
  constraint order_items_line_total_mc_positive
    check (line_total_mc > 0),
  constraint order_items_line_total_mc_matches_components
    check (line_total_mc = unit_price_mc * quantity)
);

create index idx_order_items_order_id
on public.order_items (order_id);

alter table public.vendor_menu_items enable row level security;
alter table public.vendor_menu_items force row level security;
alter table public.order_items enable row level security;
alter table public.order_items force row level security;

drop policy if exists vendor_menu_items_select_active_or_owner_or_admin on public.vendor_menu_items;
create policy vendor_menu_items_select_active_or_owner_or_admin
on public.vendor_menu_items
for select
using (
  is_active = true
  or vendor_profile_id = auth.uid()
  or public.is_admin()
);

drop policy if exists vendor_menu_items_insert_owner_or_admin on public.vendor_menu_items;
create policy vendor_menu_items_insert_owner_or_admin
on public.vendor_menu_items
for insert
with check (
  vendor_profile_id = auth.uid()
  or public.is_admin()
);

drop policy if exists vendor_menu_items_update_owner_or_admin on public.vendor_menu_items;
create policy vendor_menu_items_update_owner_or_admin
on public.vendor_menu_items
for update
using (
  vendor_profile_id = auth.uid()
  or public.is_admin()
)
with check (
  vendor_profile_id = auth.uid()
  or public.is_admin()
);

drop policy if exists order_items_select_related_order_or_admin on public.order_items;
create policy order_items_select_related_order_or_admin
on public.order_items
for select
using (
  public.can_access_order(order_id)
);

drop function if exists public.place_order(uuid, uuid, numeric, numeric, text, jsonb);

create or replace function public.place_order(
  p_student_profile_id uuid,
  p_vendor_profile_id uuid,
  p_items jsonb,
  p_delivery_fee_mc numeric(14,2) default 0,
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
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'items must be a non-empty array';
  end if;

  if p_delivery_fee_mc is null or p_delivery_fee_mc < 0 then
    raise exception 'delivery_fee_mc must be 0 or greater';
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
    total_amount_mc
  )
  values (
    p_student_profile_id,
    p_vendor_profile_id,
    v_subtotal_mc,
    p_delivery_fee_mc,
    v_subtotal_mc + p_delivery_fee_mc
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
        when p_note is null then '{}'::jsonb
        else jsonb_build_object('note', p_note)
      end
  );

  return jsonb_build_object(
    'order_id', v_order.id,
    'student_profile_id', v_order.student_profile_id,
    'vendor_profile_id', v_order.vendor_profile_id,
    'status', v_order.status,
    'subtotal_mc', v_order.subtotal_mc,
    'delivery_fee_mc', v_order.delivery_fee_mc,
    'total_amount_mc', v_order.total_amount_mc,
    'item_count', v_total_quantity
  );
end;
$$;

commit;
