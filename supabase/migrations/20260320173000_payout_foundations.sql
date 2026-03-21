begin;

create type public.payout_request_type as enum (
  'rider_withdrawal',
  'vendor_payout'
);

create type public.payout_request_status as enum (
  'requested',
  'approved',
  'rejected',
  'paid'
);

create table public.payout_requests (
  id uuid primary key default gen_random_uuid(),
  beneficiary_profile_id uuid not null references public.profiles (id) on delete restrict,
  beneficiary_role public.profile_role not null,
  request_type public.payout_request_type not null,
  status public.payout_request_status not null default 'requested',
  total_amount_mc numeric(14,2) not null,
  requested_at timestamptz not null default timezone('utc', now()),
  approved_at timestamptz,
  rejected_at timestamptz,
  paid_at timestamptz,
  requested_note text,
  admin_note text,
  payout_reference text,
  approved_by_profile_id uuid references public.profiles (id) on delete set null,
  rejected_by_profile_id uuid references public.profiles (id) on delete set null,
  paid_by_profile_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint payout_requests_total_amount_mc_positive
    check (total_amount_mc > 0),
  constraint payout_requests_beneficiary_role_check
    check (beneficiary_role in ('vendor', 'rider')),
  constraint payout_requests_request_type_role_check
    check (
      (beneficiary_role = 'rider' and request_type = 'rider_withdrawal')
      or (beneficiary_role = 'vendor' and request_type = 'vendor_payout')
    ),
  constraint payout_requests_status_timestamps_check
    check (
      (status = 'requested' and approved_at is null and rejected_at is null and paid_at is null)
      or (status = 'approved' and approved_at is not null and rejected_at is null and paid_at is null)
      or (status = 'rejected' and rejected_at is not null and paid_at is null)
      or (status = 'paid' and approved_at is not null and paid_at is not null)
    )
);

create table public.payout_request_items (
  id uuid primary key default gen_random_uuid(),
  payout_request_id uuid not null references public.payout_requests (id) on delete cascade,
  vendor_earning_id uuid references public.vendor_earnings (id) on delete restrict,
  rider_earning_id uuid references public.rider_earnings (id) on delete restrict,
  amount_mc numeric(14,2) not null,
  created_at timestamptz not null default timezone('utc', now()),
  constraint payout_request_items_amount_mc_positive
    check (amount_mc > 0),
  constraint payout_request_items_exactly_one_earning_check
    check (
      (vendor_earning_id is not null and rider_earning_id is null)
      or (vendor_earning_id is null and rider_earning_id is not null)
    )
);

create unique index uq_payout_request_items_vendor_earning_id
on public.payout_request_items (vendor_earning_id)
where vendor_earning_id is not null;

create unique index uq_payout_request_items_rider_earning_id
on public.payout_request_items (rider_earning_id)
where rider_earning_id is not null;

create index idx_payout_requests_beneficiary_profile_id_status
on public.payout_requests (beneficiary_profile_id, status);

create index idx_payout_requests_status_requested_at
on public.payout_requests (status, requested_at);

create index idx_payout_request_items_payout_request_id
on public.payout_request_items (payout_request_id);

create trigger set_payout_requests_updated_at
before update on public.payout_requests
for each row
execute function public.set_updated_at();

create or replace function public._create_payout_request(
  p_actor_profile_id uuid,
  p_expected_role public.profile_role,
  p_request_type public.payout_request_type,
  p_minimum_amount_mc numeric(14,2),
  p_requested_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_request_id uuid;
  v_total_amount_mc numeric(14,2);
  v_item_count integer;
  v_row record;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> p_expected_role then
    raise exception 'only % can create this payout request', p_expected_role;
  end if;

  if (p_expected_role = 'rider' and p_request_type <> 'rider_withdrawal')
    or (p_expected_role = 'vendor' and p_request_type <> 'vendor_payout') then
    raise exception 'payout request type % does not match beneficiary role %', p_request_type, p_expected_role;
  end if;

  if p_expected_role = 'rider' then
    select
      coalesce(sum(src.net_amount_mc), 0),
      count(*)
    into v_total_amount_mc, v_item_count
    from (
      select re.id, re.net_amount_mc
      from public.rider_earnings re
      where re.rider_profile_id = p_actor_profile_id
        and re.settlement_status = 'available'
        and not exists (
          select 1
          from public.payout_request_items pri
          where pri.rider_earning_id = re.id
        )
      order by re.created_at
      for update skip locked
    ) src;
  else
    select
      coalesce(sum(src.net_amount_mc), 0),
      count(*)
    into v_total_amount_mc, v_item_count
    from (
      select ve.id, ve.net_amount_mc
      from public.vendor_earnings ve
      where ve.vendor_profile_id = p_actor_profile_id
        and ve.settlement_status = 'available'
        and not exists (
          select 1
          from public.payout_request_items pri
          where pri.vendor_earning_id = ve.id
        )
      order by ve.created_at
      for update skip locked
    ) src;
  end if;

  if v_item_count = 0 then
    raise exception 'no available earnings found for payout request';
  end if;

  if v_total_amount_mc < p_minimum_amount_mc then
    raise exception 'payout request total %.2f is below minimum %.2f', v_total_amount_mc, p_minimum_amount_mc;
  end if;

  insert into public.payout_requests (
    beneficiary_profile_id,
    beneficiary_role,
    request_type,
    total_amount_mc,
    requested_note
  )
  values (
    p_actor_profile_id,
    p_expected_role,
    p_request_type,
    v_total_amount_mc,
    p_requested_note
  )
  returning id into v_request_id;

  if p_expected_role = 'rider' then
    for v_row in
      select re.id, re.net_amount_mc
      from public.rider_earnings re
      where re.rider_profile_id = p_actor_profile_id
        and re.settlement_status = 'available'
        and not exists (
          select 1
          from public.payout_request_items pri
          where pri.rider_earning_id = re.id
        )
      order by re.created_at
      for update skip locked
    loop
      insert into public.payout_request_items (
        payout_request_id,
        rider_earning_id,
        amount_mc
      )
      values (
        v_request_id,
        v_row.id,
        v_row.net_amount_mc
      );
    end loop;
  else
    for v_row in
      select ve.id, ve.net_amount_mc
      from public.vendor_earnings ve
      where ve.vendor_profile_id = p_actor_profile_id
        and ve.settlement_status = 'available'
        and not exists (
          select 1
          from public.payout_request_items pri
          where pri.vendor_earning_id = ve.id
        )
      order by ve.created_at
      for update skip locked
    loop
      insert into public.payout_request_items (
        payout_request_id,
        vendor_earning_id,
        amount_mc
      )
      values (
        v_request_id,
        v_row.id,
        v_row.net_amount_mc
      );
    end loop;
  end if;

  return jsonb_build_object(
    'payout_request_id', v_request_id,
    'beneficiary_profile_id', p_actor_profile_id,
    'beneficiary_role', p_expected_role,
    'request_type', p_request_type,
    'total_amount_mc', v_total_amount_mc
  );
end;
$$;

create or replace function public.rider_request_payout(
  p_actor_profile_id uuid,
  p_requested_note text default null
)
returns jsonb
language plpgsql
as $$
begin
  return public._create_payout_request(
    p_actor_profile_id => p_actor_profile_id,
    p_expected_role => 'rider',
    p_request_type => 'rider_withdrawal',
    p_minimum_amount_mc => 50.00,
    p_requested_note => p_requested_note
  );
end;
$$;

create or replace function public.vendor_request_payout(
  p_actor_profile_id uuid,
  p_requested_note text default null
)
returns jsonb
language plpgsql
as $$
begin
  return public._create_payout_request(
    p_actor_profile_id => p_actor_profile_id,
    p_expected_role => 'vendor',
    p_request_type => 'vendor_payout',
    p_minimum_amount_mc => 0.01,
    p_requested_note => p_requested_note
  );
end;
$$;

create or replace function public.admin_approve_payout(
  p_payout_request_id uuid,
  p_actor_profile_id uuid,
  p_admin_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_request public.payout_requests%rowtype;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can approve payout requests';
  end if;

  select *
  into v_request
  from public.payout_requests
  where id = p_payout_request_id
  for update;

  if not found then
    raise exception 'payout request not found: %', p_payout_request_id;
  end if;

  if v_request.status <> 'requested' then
    raise exception 'payout request % must be requested before approval; current status is %', p_payout_request_id, v_request.status;
  end if;

  update public.payout_requests
  set
    status = 'approved',
    approved_at = timezone('utc', now()),
    approved_by_profile_id = p_actor_profile_id,
    admin_note = p_admin_note
  where id = p_payout_request_id;

  return jsonb_build_object(
    'payout_request_id', p_payout_request_id,
    'status', 'approved'
  );
end;
$$;

create or replace function public.admin_reject_payout(
  p_payout_request_id uuid,
  p_actor_profile_id uuid,
  p_admin_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_request public.payout_requests%rowtype;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can reject payout requests';
  end if;

  select *
  into v_request
  from public.payout_requests
  where id = p_payout_request_id
  for update;

  if not found then
    raise exception 'payout request not found: %', p_payout_request_id;
  end if;

  if v_request.status not in ('requested', 'approved') then
    raise exception 'payout request % cannot be rejected from status %', p_payout_request_id, v_request.status;
  end if;

  update public.payout_requests
  set
    status = 'rejected',
    rejected_at = timezone('utc', now()),
    rejected_by_profile_id = p_actor_profile_id,
    admin_note = p_admin_note
  where id = p_payout_request_id;

  delete from public.payout_request_items
  where payout_request_id = p_payout_request_id;

  return jsonb_build_object(
    'payout_request_id', p_payout_request_id,
    'status', 'rejected'
  );
end;
$$;

create or replace function public.admin_mark_payout_paid(
  p_payout_request_id uuid,
  p_actor_profile_id uuid,
  p_payout_reference text default null,
  p_admin_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_request public.payout_requests%rowtype;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can mark payout requests paid';
  end if;

  select *
  into v_request
  from public.payout_requests
  where id = p_payout_request_id
  for update;

  if not found then
    raise exception 'payout request not found: %', p_payout_request_id;
  end if;

  if v_request.status <> 'approved' then
    raise exception 'payout request % must be approved before payment; current status is %', p_payout_request_id, v_request.status;
  end if;

  update public.payout_requests
  set
    status = 'paid',
    paid_at = timezone('utc', now()),
    paid_by_profile_id = p_actor_profile_id,
    payout_reference = p_payout_reference,
    admin_note = p_admin_note
  where id = p_payout_request_id;

  update public.vendor_earnings ve
  set
    settlement_status = 'settled',
    settled_at = coalesce(ve.settled_at, timezone('utc', now()))
  from public.payout_request_items pri
  where pri.payout_request_id = p_payout_request_id
    and pri.vendor_earning_id = ve.id;

  update public.rider_earnings re
  set
    settlement_status = 'settled',
    settled_at = coalesce(re.settled_at, timezone('utc', now()))
  from public.payout_request_items pri
  where pri.payout_request_id = p_payout_request_id
    and pri.rider_earning_id = re.id;

  return jsonb_build_object(
    'payout_request_id', p_payout_request_id,
    'status', 'paid'
  );
end;
$$;

commit;
