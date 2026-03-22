begin;

create table if not exists public.vendors (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  is_approved boolean not null default false,
  approved_at timestamptz,
  rejected_at timestamptz,
  review_note text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.riders (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  is_verified boolean not null default false,
  verified_at timestamptz,
  rejected_at timestamptz,
  review_note text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

insert into public.vendors (
  profile_id,
  is_approved,
  approved_at,
  created_at,
  updated_at
)
select
  p.id,
  true,
  coalesce(p.onboarding_completed_at, p.created_at, timezone('utc', now())),
  timezone('utc', now()),
  timezone('utc', now())
from public.profiles p
where p.role = 'vendor'
on conflict (profile_id) do nothing;

insert into public.riders (
  profile_id,
  is_verified,
  verified_at,
  created_at,
  updated_at
)
select
  p.id,
  true,
  coalesce(p.onboarding_completed_at, p.created_at, timezone('utc', now())),
  timezone('utc', now()),
  timezone('utc', now())
from public.profiles p
where p.role = 'rider'
on conflict (profile_id) do nothing;

alter table public.vendors enable row level security;
alter table public.vendors force row level security;
alter table public.riders enable row level security;
alter table public.riders force row level security;

drop policy if exists vendors_select_own_or_admin on public.vendors;
create policy vendors_select_own_or_admin
on public.vendors
for select
using (
  profile_id = auth.uid()
  or public.is_admin()
);

drop policy if exists vendors_update_admin_only on public.vendors;
create policy vendors_update_admin_only
on public.vendors
for update
using (public.is_admin())
with check (public.is_admin());

drop policy if exists riders_select_own_or_admin on public.riders;
create policy riders_select_own_or_admin
on public.riders
for select
using (
  profile_id = auth.uid()
  or public.is_admin()
);

drop policy if exists riders_update_admin_only on public.riders;
create policy riders_update_admin_only
on public.riders
for update
using (public.is_admin())
with check (public.is_admin());

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(new.raw_user_meta_data ->> 'role', 'student');
  v_normalized_role public.profile_role;
begin
  if v_role not in ('student', 'vendor', 'rider') then
    v_role := 'student';
  end if;

  v_normalized_role := v_role::public.profile_role;

  insert into public.profiles (
    id,
    role,
    full_name,
    business_name,
    created_at,
    updated_at
  )
  values (
    new.id,
    v_normalized_role,
    case
      when v_normalized_role = 'vendor' then nullif(new.raw_user_meta_data ->> 'business_name', '')
      else nullif(new.raw_user_meta_data ->> 'full_name', '')
    end,
    nullif(new.raw_user_meta_data ->> 'business_name', ''),
    timezone('utc', now()),
    timezone('utc', now())
  )
  on conflict (id) do update
  set role = excluded.role;

  insert into public.wallet_accounts (profile_id)
  values (new.id)
  on conflict (profile_id) do nothing;

  if v_normalized_role = 'vendor' then
    insert into public.vendors (profile_id)
    values (new.id)
    on conflict (profile_id) do nothing;
  elsif v_normalized_role = 'rider' then
    insert into public.riders (profile_id)
    values (new.id)
    on conflict (profile_id) do nothing;
  end if;

  return new;
end;
$$;

create or replace function public.admin_set_vendor_approval(
  p_vendor_profile_id uuid,
  p_actor_profile_id uuid,
  p_is_approved boolean,
  p_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_vendor public.vendors%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_action text;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can review vendors';
  end if;

  select *
  into v_vendor
  from public.vendors
  where profile_id = p_vendor_profile_id
  for update;

  if not found then
    raise exception 'vendor record not found: %', p_vendor_profile_id;
  end if;

  update public.vendors
  set
    is_approved = p_is_approved,
    approved_at = case
      when p_is_approved then coalesce(v_vendor.approved_at, timezone('utc', now()))
      else null
    end,
    rejected_at = case
      when p_is_approved then null
      else timezone('utc', now())
    end,
    review_note = v_note,
    updated_at = timezone('utc', now())
  where profile_id = p_vendor_profile_id;

  v_action := case when p_is_approved then 'approve_vendor' else 'reject_vendor' end;

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'order_admin_action',
    p_target_table => 'vendors',
    p_target_id => p_vendor_profile_id,
    p_metadata => jsonb_build_object(
      'admin_action', v_action,
      'vendor_profile_id', p_vendor_profile_id,
      'previous_is_approved', v_vendor.is_approved,
      'new_is_approved', p_is_approved,
      'note', v_note,
      'previous_rejected_at', v_vendor.rejected_at,
      'new_rejected_at', case when p_is_approved then null else timezone('utc', now()) end
    )
  );

  return jsonb_build_object(
    'profile_id', p_vendor_profile_id,
    'is_approved', p_is_approved,
    'status', case when p_is_approved then 'approved' else 'rejected' end
  );
end;
$$;

create or replace function public.admin_set_rider_verification(
  p_rider_profile_id uuid,
  p_actor_profile_id uuid,
  p_is_verified boolean,
  p_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_rider public.riders%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_action text;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can review riders';
  end if;

  select *
  into v_rider
  from public.riders
  where profile_id = p_rider_profile_id
  for update;

  if not found then
    raise exception 'rider record not found: %', p_rider_profile_id;
  end if;

  update public.riders
  set
    is_verified = p_is_verified,
    verified_at = case
      when p_is_verified then coalesce(v_rider.verified_at, timezone('utc', now()))
      else null
    end,
    rejected_at = case
      when p_is_verified then null
      else timezone('utc', now())
    end,
    review_note = v_note,
    updated_at = timezone('utc', now())
  where profile_id = p_rider_profile_id;

  v_action := case when p_is_verified then 'verify_rider' else 'reject_rider' end;

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'order_admin_action',
    p_target_table => 'riders',
    p_target_id => p_rider_profile_id,
    p_metadata => jsonb_build_object(
      'admin_action', v_action,
      'rider_profile_id', p_rider_profile_id,
      'previous_is_verified', v_rider.is_verified,
      'new_is_verified', p_is_verified,
      'note', v_note,
      'previous_rejected_at', v_rider.rejected_at,
      'new_rejected_at', case when p_is_verified then null else timezone('utc', now()) end
    )
  );

  return jsonb_build_object(
    'profile_id', p_rider_profile_id,
    'is_verified', p_is_verified,
    'status', case when p_is_verified then 'approved' else 'rejected' end
  );
end;
$$;

commit;
