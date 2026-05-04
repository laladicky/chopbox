begin;

alter type public.profile_role add value if not exists 'super_admin';

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role::text in ('admin', 'super_admin')
  )
$$;

create or replace function public.admin_verify_rider(
  p_rider_profile_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_role text;
  v_rider public.riders%rowtype;
begin
  select p.role::text
  into v_actor_role
  from public.profiles p
  where p.id = auth.uid();

  if v_actor_role not in ('admin', 'super_admin') then
    raise exception 'permission denied: admin or super_admin role required';
  end if;

  update public.riders r
  set
    is_verified = true,
    verified_at = coalesce(r.verified_at, timezone('utc', now())),
    rejected_at = null,
    review_note = null,
    updated_at = timezone('utc', now())
  where r.profile_id = p_rider_profile_id
    and exists (
      select 1
      from public.profiles p
      where p.id = p_rider_profile_id
        and p.role::text = 'rider'
    )
  returning *
  into v_rider;

  if not found then
    raise exception 'rider profile not found: %', p_rider_profile_id;
  end if;

  return jsonb_build_object(
    'profile_id', v_rider.profile_id,
    'is_verified', v_rider.is_verified,
    'verified_at', v_rider.verified_at
  );
end;
$$;

create or replace function public.admin_approve_vendor(
  p_vendor_profile_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_role text;
  v_vendor public.vendors%rowtype;
begin
  select p.role::text
  into v_actor_role
  from public.profiles p
  where p.id = auth.uid();

  if v_actor_role not in ('admin', 'super_admin') then
    raise exception 'permission denied: admin or super_admin role required';
  end if;

  update public.vendors v
  set
    is_approved = true,
    approved_at = coalesce(v.approved_at, timezone('utc', now())),
    rejected_at = null,
    review_note = null,
    updated_at = timezone('utc', now())
  where v.profile_id = p_vendor_profile_id
    and exists (
      select 1
      from public.profiles p
      where p.id = p_vendor_profile_id
        and p.role::text = 'vendor'
    )
  returning *
  into v_vendor;

  if not found then
    raise exception 'vendor profile not found: %', p_vendor_profile_id;
  end if;

  return jsonb_build_object(
    'profile_id', v_vendor.profile_id,
    'is_approved', v_vendor.is_approved,
    'approved_at', v_vendor.approved_at
  );
end;
$$;

create or replace function public.promote_to_admin(
  p_target_profile_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_role text;
  v_target public.profiles%rowtype;
begin
  select p.role::text
  into v_actor_role
  from public.profiles p
  where p.id = auth.uid();

  if v_actor_role <> 'super_admin' then
    raise exception 'permission denied: super_admin role required';
  end if;

  update public.profiles p
  set
    role = 'admin'::public.profile_role,
    updated_at = timezone('utc', now())
  where p.id = p_target_profile_id
    and p.role::text <> 'super_admin'
  returning *
  into v_target;

  if not found then
    raise exception 'target profile not found or cannot be promoted: %', p_target_profile_id;
  end if;

  return jsonb_build_object(
    'profile_id', v_target.id,
    'role', v_target.role
  );
end;
$$;

revoke all on function public.admin_verify_rider(uuid) from public;
revoke all on function public.admin_approve_vendor(uuid) from public;
revoke all on function public.promote_to_admin(uuid) from public;

grant execute on function public.admin_verify_rider(uuid) to authenticated;
grant execute on function public.admin_approve_vendor(uuid) to authenticated;
grant execute on function public.promote_to_admin(uuid) to authenticated;

commit;
