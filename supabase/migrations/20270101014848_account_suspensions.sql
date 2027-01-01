-- Suspend / lift suspension for vendors, riders and students.
-- Kept in its own table because users can update their own profiles row.
-- Existing tables, rows and functions are not altered; only triggers are added to orders and riders.
begin;

create table public.account_suspensions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 3 and 500),
  suspended_by uuid references public.profiles(id) on delete set null,
  suspended_at timestamptz not null default now(),
  lift_reason text check (char_length(btrim(lift_reason)) between 3 and 500),
  lifted_by uuid references public.profiles(id) on delete set null,
  lifted_at timestamptz
);

-- At most one active suspension per account; lifted ones stay as history.
create unique index account_suspensions_one_active_idx
  on public.account_suspensions (profile_id) where lifted_at is null;
create index account_suspensions_profile_idx on public.account_suspensions (profile_id);

alter table public.account_suspensions enable row level security;
revoke all on public.account_suspensions from public, anon, authenticated;
grant select on public.account_suspensions to authenticated;

create policy account_suspensions_select_admin_only
  on public.account_suspensions for select to authenticated
  using (public.is_admin());

create function public._is_account_suspended(p_profile_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.account_suspensions s
    where s.profile_id = p_profile_id and s.lifted_at is null
  );
$$;

-- Blocks new orders and new rider assignments. Every other order update passes, so
-- orders already in progress can finish, be cancelled and be refunded.
create function public._enforce_order_suspensions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if public._is_account_suspended(new.student_profile_id) then
      raise exception 'Your account is suspended, so you can''t place new orders. Your Meal Credits are safe. Please contact ChopBox support.';
    end if;
    if public._is_account_suspended(new.vendor_profile_id) then
      raise exception 'This vendor is not taking orders right now. Please choose another vendor.';
    end if;
  end if;

  if new.rider_profile_id is not null
     and (tg_op = 'INSERT' or new.rider_profile_id is distinct from old.rider_profile_id)
     and public._is_account_suspended(new.rider_profile_id) then
    raise exception 'This rider account is suspended and can''t take new deliveries.';
  end if;

  return new;
end;
$$;

create trigger enforce_order_suspensions
  before insert or update of rider_profile_id on public.orders
  for each row execute function public._enforce_order_suspensions();

create function public._enforce_rider_suspension()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public._is_account_suspended(new.profile_id) then
    raise exception 'Your rider account is suspended, so you can''t go online. Please contact ChopBox support.';
  end if;
  return new;
end;
$$;

create trigger enforce_rider_suspension
  before insert or update of is_online on public.riders
  for each row when (new.is_online) execute function public._enforce_rider_suspension();

create function public.admin_suspend_account(p_profile_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_suspension public.account_suspensions%rowtype;
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'permission denied: admin or super_admin role required';
  end if;
  if char_length(v_reason) not between 3 and 500 then
    raise exception 'Please give a reason between 3 and 500 characters.';
  end if;

  -- Waits for any claim in progress. "no key" avoids deadlocking with an order being placed.
  select p.role::text into v_role
  from public.profiles p where p.id = p_profile_id
  for no key update;

  if v_role is null then
    raise exception 'account not found: %', p_profile_id;
  end if;
  if v_role not in ('vendor', 'rider', 'student') then
    raise exception 'Only vendors, riders and students can be suspended.';
  end if;
  if public._is_account_suspended(p_profile_id) then
    raise exception 'This account is already suspended.';
  end if;

  if v_role = 'vendor' then
    perform 1 from public.vendors v where v.profile_id = p_profile_id for no key update;
  end if;

  insert into public.account_suspensions (profile_id, reason, suspended_by)
  values (p_profile_id, v_reason, auth.uid())
  returning * into v_suspension;

  if v_role = 'rider' then
    update public.riders r
    set is_online = false, updated_at = now()
    where r.profile_id = p_profile_id and r.is_online;
  end if;

  insert into public.admin_audit_logs (actor_profile_id, action, target_table, target_id, payload)
  values (auth.uid(), 'suspend_account', 'profiles', p_profile_id,
    jsonb_build_object('suspension_id', v_suspension.id, 'role', v_role, 'reason', v_reason));

  return to_jsonb(v_suspension);
end;
$$;

create function public.admin_lift_suspension(p_profile_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
  v_suspension public.account_suspensions%rowtype;
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'permission denied: admin or super_admin role required';
  end if;
  if char_length(v_reason) not between 3 and 500 then
    raise exception 'Please give a reason between 3 and 500 characters.';
  end if;

  update public.account_suspensions s
  set lifted_at = now(), lifted_by = auth.uid(), lift_reason = v_reason
  where s.profile_id = p_profile_id and s.lifted_at is null
  returning * into v_suspension;

  if not found then
    raise exception 'This account is not suspended.';
  end if;

  insert into public.admin_audit_logs (actor_profile_id, action, target_table, target_id, payload)
  values (auth.uid(), 'lift_suspension', 'profiles', p_profile_id,
    jsonb_build_object('suspension_id', v_suspension.id, 'reason', v_reason,
      'original_reason', v_suspension.reason));

  return to_jsonb(v_suspension);
end;
$$;

-- Lets the student app grey out vendors. Returns ids only, never the reason.
create function public.get_suspended_vendor_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select s.profile_id
  from public.account_suspensions s
  join public.profiles p on p.id = s.profile_id
  where s.lifted_at is null and p.role::text = 'vendor';
$$;

-- Lets the signed-in person see that they are suspended. Yes/no only, never the reason.
create function public.is_my_account_suspended()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public._is_account_suspended(auth.uid());
$$;

revoke all on function public._is_account_suspended(uuid) from public, anon, authenticated;
revoke all on function public._enforce_order_suspensions() from public, anon, authenticated;
revoke all on function public._enforce_rider_suspension() from public, anon, authenticated;
revoke all on function public.admin_suspend_account(uuid, text) from public, anon;
revoke all on function public.admin_lift_suspension(uuid, text) from public, anon;
revoke all on function public.get_suspended_vendor_ids() from public, anon;
revoke all on function public.is_my_account_suspended() from public, anon;
grant execute on function public.admin_suspend_account(uuid, text) to authenticated;
grant execute on function public.admin_lift_suspension(uuid, text) to authenticated;
grant execute on function public.get_suspended_vendor_ids() to authenticated;
grant execute on function public.is_my_account_suspended() to authenticated;

commit;
