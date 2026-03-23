begin;

create table if not exists public.dropoff_locations (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name text not null,
  category text not null,
  zone text not null,
  lat numeric(9,6) not null,
  lng numeric(9,6) not null,
  is_active boolean not null default true,
  sort_order integer not null,
  search_text text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint dropoff_locations_code_unique unique (code),
  constraint dropoff_locations_name_not_blank check (btrim(name) <> ''),
  constraint dropoff_locations_category_valid check (category in ('hall_hostel', 'academic', 'transport_gate', 'anchor_point', 'off_campus_hostel')),
  constraint dropoff_locations_zone_valid check (zone in ('old_site', 'new_site', 'amamoma', 'ayensu', 'kwaprow', 'school_bus_road', 'abura')),
  constraint dropoff_locations_lat_range check (lat between -90 and 90),
  constraint dropoff_locations_lng_range check (lng between -180 and 180),
  constraint dropoff_locations_sort_order_positive check (sort_order > 0),
  constraint dropoff_locations_search_text_not_blank check (btrim(search_text) <> '')
);

create index if not exists idx_dropoff_locations_active_sort
on public.dropoff_locations (is_active, sort_order asc);

create index if not exists idx_dropoff_locations_zone_sort
on public.dropoff_locations (zone, sort_order asc);

drop trigger if exists set_dropoff_locations_updated_at on public.dropoff_locations;
create trigger set_dropoff_locations_updated_at
before update on public.dropoff_locations
for each row
execute function public.set_updated_at();

alter table public.dropoff_locations enable row level security;
alter table public.dropoff_locations force row level security;

drop policy if exists dropoff_locations_select_active_authenticated on public.dropoff_locations;
create policy dropoff_locations_select_active_authenticated
on public.dropoff_locations
for select
using (
  (auth.role() = 'authenticated' and is_active = true)
  or public.is_admin()
);

insert into public.dropoff_locations (
  code,
  name,
  category,
  zone,
  lat,
  lng,
  is_active,
  sort_order,
  search_text
)
values
  ('OS-HH-ADEHYE-HALL', 'Adehye Hall', 'hall_hostel', 'old_site', 5.105400, -1.286300, true, 1, 'adehye hall os-hh-adehye-hall old site'),
  ('OS-HH-ATLANTIC-HALL', 'Atlantic Hall', 'hall_hostel', 'old_site', 5.105600, -1.287000, true, 2, 'atlantic hall os-hh-atlantic-hall old site'),
  ('OS-HH-OGUAA-HALL', 'Oguaa Hall', 'hall_hostel', 'old_site', 5.105000, -1.286100, true, 3, 'os-hh-oguaa-hall oguaa hall old site'),
  ('OS-TG-OLD-SITE-TAXI-RANK', 'Old Site Taxi Rank', 'transport_gate', 'old_site', 5.105200, -1.285500, true, 4, 'os-tg-old-site-taxi-rank old site old site taxi rank'),
  ('OS-TG-UCC-GATE', 'UCC Gate (Main Entrance)', 'transport_gate', 'old_site', 5.104500, -1.284000, true, 5, 'os-tg-ucc-gate old site ucc gate (main entrance)'),
  ('OS-TG-UCC-HOSPITAL-PHARMACY', 'UCC Hospital Pharmacy', 'transport_gate', 'old_site', 5.106500, -1.283500, true, 6, 'os-tg-ucc-hospital-pharmacy old site ucc hospital pharmacy'),
  ('OS-TG-UCC-SPORTS-COMPLEX-ENTRANCE', 'UCC Sports Complex Entrance', 'transport_gate', 'old_site', 5.103900, -1.281200, true, 7, 'os-tg-ucc-sports-complex-entrance old site ucc sports complex entrance'),
  ('NS-HH-ALUMNI-HOSTEL', 'Alumni Hostel', 'hall_hostel', 'new_site', 5.125500, -1.288500, true, 8, 'alumni hostel ns-hh-alumni-hostel new site'),
  ('NS-HH-CASLEY-HAYFORD-HALL', 'Casley Hayford Hall (Casford)', 'hall_hostel', 'new_site', 5.116800, -1.284200, true, 9, 'casley hayford hall (casford) ns-hh-casley-hayford-hall new site'),
  ('NS-HH-KWAME-NKRUMAH-HALL', 'Kwame Nkrumah Hall (KNH)', 'hall_hostel', 'new_site', 5.116400, -1.281800, true, 10, 'kwame nkrumah hall (knh) ns-hh-kwame-nkrumah-hall new site'),
  ('NS-HH-MEDICAL-HALL', 'Medical Hall', 'hall_hostel', 'new_site', 5.120200, -1.293500, true, 11, 'medical hall ns-hh-medical-hall new site'),
  ('NS-HH-PSI-HALL', 'PSI Hall', 'hall_hostel', 'new_site', 5.123200, -1.285500, true, 12, 'ns-hh-psi-hall new site psi hall'),
  ('NS-HH-SRC-HALL', 'SRC Hall', 'hall_hostel', 'new_site', 5.127800, -1.289200, true, 13, 'ns-hh-src-hall new site src hall'),
  ('NS-HH-SUPERANNUATION-HALL', 'Superannuation (GUSS) Hall', 'hall_hostel', 'new_site', 5.133500, -1.288800, true, 14, 'ns-hh-superannuation-hall new site superannuation (guss) hall'),
  ('NS-HH-VALCO-HALL', 'Valco Hall', 'hall_hostel', 'new_site', 5.115900, -1.282500, true, 15, 'ns-hh-valco-hall new site valco hall'),
  ('NS-HH-VALCO-TRUST-GRADUATE-HOSTEL', 'Valco Trust Graduate Hostel', 'hall_hostel', 'new_site', 5.120500, -1.282000, true, 16, 'ns-hh-valco-trust-graduate-hostel new site valco trust graduate hostel'),
  ('NS-AC-FELT', 'FELT (Faculty of Education LT)', 'academic', 'new_site', 5.114500, -1.291500, true, 17, 'felt (faculty of education lt) ns-ac-felt new site'),
  ('NS-AC-FACULTY-SOCIAL-SCIENCES', 'Faculty of Social Sciences (FOSS)', 'academic', 'new_site', 5.117500, -1.292000, true, 18, 'faculty of social sciences (foss) ns-ac-faculty-social-sciences new site'),
  ('NS-AC-LARGE-LECTURE-THEATRE', 'Large Lecture Theatre (LLT)', 'academic', 'new_site', 5.116000, -1.289500, true, 19, 'large lecture theatre (llt) ns-ac-large-lecture-theatre new site'),
  ('NS-AC-AUDITORIUM', 'Main Auditorium', 'academic', 'new_site', 5.116700, -1.293900, true, 20, 'main auditorium ns-ac-auditorium new site'),
  ('NS-AC-EXAMINATION-CENTER', 'New Examination Center (NEC)', 'academic', 'new_site', 5.120800, -1.293800, true, 21, 'ns-ac-examination-center new examination center (nec) new site'),
  ('NS-AC-SAM-JONAH-LIBRARY', 'Sam Jonah Library', 'academic', 'new_site', 5.116700, -1.291000, true, 22, 'ns-ac-sam-jonah-library new site sam jonah library'),
  ('NS-AC-SCHOOL-BUSINESS', 'School of Business (New Block)', 'academic', 'new_site', 5.118200, -1.294500, true, 23, 'ns-ac-school-business new site school of business (new block)'),
  ('NS-AC-SCHOOL-MEDICAL-SCIENCES', 'School of Medical Sciences (SMS)', 'academic', 'new_site', 5.120100, -1.293800, true, 24, 'ns-ac-school-medical-sciences new site school of medical sciences (sms)'),
  ('NS-AC-SCIENCE-QUADRANGLE', 'Science Quadrangle', 'academic', 'new_site', 5.115000, -1.288500, true, 25, 'ns-ac-science-quadrangle new site science quadrangle'),
  ('NS-TG-SCIENCE-BUS-STOP-SHUTTLE-STATION', 'Science Bus Stop/Shuttle Station', 'transport_gate', 'new_site', 5.115200, -1.290500, true, 26, 'ns-tg-science-bus-stop-shuttle-station new site science bus stop/shuttle station'),
  ('NS-TG-UNIVERSITY-POST-OFFICE', 'University Post Office', 'transport_gate', 'new_site', 5.116200, -1.283000, true, 27, 'ns-tg-university-post-office new site university post office'),
  ('NS-OH-FREDMEF-HOSTEL', 'Fredmef Hostel', 'off_campus_hostel', 'new_site', 5.118500, -1.285500, true, 28, 'fredmef hostel ns-oh-fredmef-hostel near new site new site'),
  ('AM-AP-AMAMOMA', 'Amamoma', 'anchor_point', 'amamoma', 5.114000, -1.293000, true, 29, 'am-ap-amamoma amamoma main entry to amamoma village new site'),
  ('AM-OH-EXOUSIA-HOSTEL', 'Exousia Hostel', 'off_campus_hostel', 'amamoma', 5.108700, -1.295600, true, 30, 'am-oh-exousia-hostel amamoma exousia hostel'),
  ('AM-OH-GASCON-HOSTELS', 'Gascon Hostels', 'off_campus_hostel', 'amamoma', 5.111500, -1.293800, true, 31, 'am-oh-gascon-hostels amamoma gascon hostels'),
  ('AM-OH-JODOK-HOSTEL', 'Jodok Hostel', 'off_campus_hostel', 'amamoma', 5.110200, -1.294100, true, 32, 'am-oh-jodok-hostel amamoma jodok hostel'),
  ('AY-AP-SCIENCE-MARKET', 'Science Market', 'anchor_point', 'ayensu', 5.114800, -1.289000, true, 33, 'ay-ap-science-market ayensu boundary between campus/ayensu science market'),
  ('AY-OH-AYENSU-PLAZA-HOSTEL', 'Ayensu Plaza Hostel', 'off_campus_hostel', 'ayensu', 5.115600, -1.298700, true, 34, 'ay-oh-ayensu-plaza-hostel ayensu ayensu plaza hostel'),
  ('AY-OH-AYENSU-ROUND-PALACE', 'Ayensu Round Palace', 'off_campus_hostel', 'ayensu', 5.113600, -1.303600, true, 35, 'ay-oh-ayensu-round-palace ayensu ayensu round palace'),
  ('AY-OH-GOLDEN-ROYAL-PALACE', 'Golden Royal Palace', 'off_campus_hostel', 'ayensu', 5.116000, -1.299500, true, 36, 'ay-oh-golden-royal-palace ayensu golden royal palace near ayensu'),
  ('KW-TG-KWAPROW', 'Kwaprow', 'transport_gate', 'kwaprow', 5.122000, -1.296000, true, 37, 'kw-tg-kwaprow kwaprow new site'),
  ('KW-AP-KWAPROW-JUNCTION', 'Kwaprow Junction', 'anchor_point', 'kwaprow', 5.124500, -1.298000, true, 38, 'kw-ap-kwaprow-junction kwaprow kwaprow junction main entry for northern hostels'),
  ('KW-OH-RUSSIAN-LODGE-HOSTEL', 'Russian Lodge Hostel', 'off_campus_hostel', 'kwaprow', 5.120600, -1.301200, true, 39, 'kw-oh-russian-lodge-hostel kwaprow russian lodge hostel'),
  ('KW-OH-SAMBRIDGE-HOSTEL', 'Sambridge Hostel', 'off_campus_hostel', 'kwaprow', 5.125100, -1.298600, true, 40, 'kw-oh-sambridge-hostel kwaprow sambridge hostel'),
  ('KW-OH-STERNA-HOSTEL', 'Sterna Hostel', 'off_campus_hostel', 'kwaprow', 5.123500, -1.297500, true, 41, 'kw-oh-sterna-hostel kwaprow sterna hostel'),
  ('KW-OH-NEST-HOSTEL', 'The Nest Hostel', 'off_campus_hostel', 'kwaprow', 5.120800, -1.299200, true, 42, 'kw-oh-nest-hostel kwaprow the nest hostel'),
  ('SBR-AC-CODE-CENTER', 'CoDE Center', 'academic', 'school_bus_road', 5.119500, -1.295000, true, 43, 'code (distance education) code center distance education large landmark on school bus rd new site sbr-ac-code-center school bus road'),
  ('SBR-AP-FIRE-SERVICE-STATION', 'Fire Service Station', 'anchor_point', 'school_bus_road', 5.113500, -1.286500, true, 44, 'fire service station landmark on school bus road sbr-ap-fire-service-station school bus road'),
  ('SBR-OH-BADUWA-HOSTEL', 'Baduwa Hostel', 'off_campus_hostel', 'school_bus_road', 5.113300, -1.292000, true, 45, 'amamoma / school bus rd baduwa hostel sbr-oh-baduwa-hostel school bus road'),
  ('SBR-OH-JULIBORN-HOSTEL', 'Juliborn Hostel', 'off_campus_hostel', 'school_bus_road', 5.114200, -1.294500, true, 46, 'juliborn hostel sbr-oh-juliborn-hostel school bus road school bus road area'),
  ('SBR-OH-ZION-HOSTEL', 'Zion Hostel', 'off_campus_hostel', 'school_bus_road', 5.113800, -1.288500, true, 47, 'sbr-oh-zion-hostel school bus road zion hostel'),
  ('AB-OH-DANICOM-INTERNATIONAL', 'Danicom International', 'off_campus_hostel', 'abura', 5.104200, -1.278500, true, 48, 'ab-oh-danicom-international abura abura / near gate danicom international')
on conflict (code) do update
set
  name = excluded.name,
  category = excluded.category,
  zone = excluded.zone,
  lat = excluded.lat,
  lng = excluded.lng,
  is_active = excluded.is_active,
  sort_order = excluded.sort_order,
  search_text = excluded.search_text,
  updated_at = timezone('utc', now());

alter table public.orders
  add column if not exists dropoff_location_id uuid references public.dropoff_locations (id) on delete restrict,
  add column if not exists dropoff_location_code text,
  add column if not exists dropoff_location_name text,
  add column if not exists dropoff_lat numeric(9,6),
  add column if not exists dropoff_lng numeric(9,6),
  add column if not exists dropoff_zone text,
  add column if not exists dropoff_room_note text,
  add column if not exists dropoff_display_address text;

alter table public.orders
  drop constraint if exists orders_dropoff_location_code_not_blank,
  drop constraint if exists orders_dropoff_location_name_not_blank,
  drop constraint if exists orders_dropoff_zone_valid,
  drop constraint if exists orders_dropoff_room_note_valid,
  drop constraint if exists orders_dropoff_display_address_not_blank;

alter table public.orders
  add constraint orders_dropoff_location_code_not_blank
    check (dropoff_location_code is null or btrim(dropoff_location_code) <> ''),
  add constraint orders_dropoff_location_name_not_blank
    check (dropoff_location_name is null or btrim(dropoff_location_name) <> ''),
  add constraint orders_dropoff_zone_valid
    check (dropoff_zone is null or dropoff_zone in ('old_site', 'new_site', 'amamoma', 'ayensu', 'kwaprow', 'school_bus_road', 'abura')),
  add constraint orders_dropoff_room_note_valid
    check (
      dropoff_room_note is null
      or (btrim(dropoff_room_note) <> '' and char_length(dropoff_room_note) <= 120)
    ),
  add constraint orders_dropoff_display_address_not_blank
    check (dropoff_display_address is null or btrim(dropoff_display_address) <> '');

create index if not exists idx_orders_dropoff_location_id
on public.orders (dropoff_location_id);

create index if not exists idx_orders_dropoff_zone_status
on public.orders (dropoff_zone, status, placed_at desc);

update public.orders
set dropoff_display_address = delivery_location
where dropoff_display_address is null
  and delivery_location is not null;

create or replace function public.dropoff_zone_label(p_zone text)
returns text
language sql
immutable
as $$
  select case p_zone
    when 'old_site' then 'Old Site'
    when 'new_site' then 'New Site'
    when 'amamoma' then 'Amamoma'
    when 'ayensu' then 'Ayensu'
    when 'kwaprow' then 'Kwaprow'
    when 'school_bus_road' then 'School Bus Road'
    when 'abura' then 'Abura'
    else 'Campus'
  end
$$;

create or replace function public.compose_dropoff_display_address(
  p_name text,
  p_zone text,
  p_room_note text default null
)
returns text
language plpgsql
immutable
as $$
declare
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
  v_zone_label text := public.dropoff_zone_label(p_zone);
  v_room_note text := nullif(btrim(coalesce(p_room_note, '')), '');
begin
  if v_name is null then
    return null;
  end if;

  if v_room_note is null then
    return format('%s, %s', v_name, v_zone_label);
  end if;

  return format('%s, %s - %s', v_name, v_zone_label, v_room_note);
end;
$$;

drop function if exists public.place_order(uuid, uuid, jsonb, numeric, timestamptz, uuid, text, text, jsonb);
drop function if exists public.place_order(uuid, uuid, jsonb, numeric, timestamptz, text, text, jsonb);

create or replace function public.place_order(
  p_student_profile_id uuid,
  p_vendor_profile_id uuid,
  p_items jsonb,
  p_delivery_fee_mc numeric(14,2) default 0,
  p_scheduled_for timestamptz default null,
  p_dropoff_location_id uuid default null,
  p_dropoff_room_note text default null,
  p_note text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
as $$
declare
  v_student public.profiles%rowtype;
  v_vendor public.profiles%rowtype;
  v_dropoff_location public.dropoff_locations%rowtype;
  v_wallet_account_id uuid;
  v_order public.orders%rowtype;
  v_item jsonb;
  v_menu_item public.vendor_menu_items%rowtype;
  v_quantity integer;
  v_subtotal_mc numeric(14,2) := 0;
  v_total_quantity integer := 0;
  v_now timestamptz := timezone('utc', now());
  v_dropoff_room_note text := nullif(btrim(coalesce(p_dropoff_room_note, '')), '');
  v_dropoff_display_address text;
  v_settlement jsonb;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'items must be a non-empty array';
  end if;

  if p_delivery_fee_mc is null or p_delivery_fee_mc < 0 then
    raise exception 'delivery_fee_mc must be 0 or greater';
  end if;

  if p_dropoff_location_id is null then
    raise exception 'dropoff_location_id is required';
  end if;

  if v_dropoff_room_note is not null and char_length(v_dropoff_room_note) > 120 then
    raise exception 'dropoff_room_note must be 120 characters or fewer';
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
  into v_dropoff_location
  from public.dropoff_locations
  where id = p_dropoff_location_id
    and is_active = true;

  if not found then
    raise exception 'selected drop-off location is not available';
  end if;

  v_dropoff_display_address := public.compose_dropoff_display_address(
    p_name => v_dropoff_location.name,
    p_zone => v_dropoff_location.zone,
    p_room_note => v_dropoff_room_note
  );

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
    dropoff_location_id,
    dropoff_location_code,
    dropoff_location_name,
    dropoff_lat,
    dropoff_lng,
    dropoff_zone,
    dropoff_room_note,
    dropoff_display_address,
    student_username
  )
  values (
    p_student_profile_id,
    p_vendor_profile_id,
    v_subtotal_mc,
    p_delivery_fee_mc,
    v_subtotal_mc + p_delivery_fee_mc,
    p_scheduled_for,
    v_dropoff_display_address,
    v_dropoff_location.id,
    v_dropoff_location.code,
    v_dropoff_location.name,
    v_dropoff_location.lat,
    v_dropoff_location.lng,
    v_dropoff_location.zone,
    v_dropoff_room_note,
    v_dropoff_display_address,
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

  v_settlement := public._initialize_order_settlement_internal(v_order.id);

  perform public.reserve_order_credits(
    p_wallet_account_id => v_wallet_account_id,
    p_order_id => v_order.id,
    p_amount_mc => v_order.total_amount_mc,
    p_description => 'Order credits reserved when student placed order',
    p_metadata => coalesce(p_metadata, '{}'::jsonb)
      || jsonb_build_object(
        'source', 'place_order',
        'item_count', v_total_quantity,
        'delivery_location', v_dropoff_display_address,
        'dropoff_location_id', v_dropoff_location.id,
        'dropoff_location_code', v_dropoff_location.code,
        'dropoff_location_name', v_dropoff_location.name,
        'dropoff_zone', v_dropoff_location.zone,
        'dropoff_room_note', v_dropoff_room_note,
        'dropoff_display_address', v_dropoff_display_address,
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
        'delivery_location', v_dropoff_display_address,
        'dropoff_location_id', v_dropoff_location.id,
        'dropoff_location_code', v_dropoff_location.code,
        'dropoff_location_name', v_dropoff_location.name,
        'dropoff_zone', v_dropoff_location.zone,
        'dropoff_room_note', v_dropoff_room_note,
        'dropoff_display_address', v_dropoff_display_address,
        'student_username', v_order.student_username,
        'gross_order_amount', v_settlement ->> 'gross_order_amount',
        'platform_fee_amount', v_settlement ->> 'platform_fee_amount',
        'vendor_net_amount', v_settlement ->> 'vendor_net_amount',
        'platform_fee_rate', v_settlement ->> 'platform_fee_rate',
        'rider_earning_amount', v_settlement ->> 'rider_earning_amount'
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
    'dropoff_location_id', v_order.dropoff_location_id,
    'dropoff_location_code', v_order.dropoff_location_code,
    'dropoff_location_name', v_order.dropoff_location_name,
    'dropoff_lat', v_order.dropoff_lat,
    'dropoff_lng', v_order.dropoff_lng,
    'dropoff_zone', v_order.dropoff_zone,
    'dropoff_room_note', v_order.dropoff_room_note,
    'dropoff_display_address', v_order.dropoff_display_address,
    'student_username', v_order.student_username,
    'gross_order_amount', (v_settlement ->> 'gross_order_amount')::numeric,
    'platform_fee_amount', (v_settlement ->> 'platform_fee_amount')::numeric,
    'vendor_net_amount', (v_settlement ->> 'vendor_net_amount')::numeric,
    'platform_fee_rate', (v_settlement ->> 'platform_fee_rate')::numeric,
    'rider_earning_amount', (v_settlement ->> 'rider_earning_amount')::numeric,
    'rider_earning_currency', v_settlement ->> 'rider_earning_currency',
    'rider_earning_status', v_settlement ->> 'rider_earning_status',
    'settlement_locked', (v_settlement ->> 'settlement_locked')::boolean
  );
end;
$$;

commit;
