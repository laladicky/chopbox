begin;

do $$
begin
  if not exists (
    select 1
    from pg_type
    where typname = 'vendor_application_status'
      and typnamespace = 'public'::regnamespace
  ) then
    create type public.vendor_application_status as enum (
      'pending',
      'approved',
      'action_needed',
      'rejected'
    );
  end if;
end
$$;

create or replace function public.generate_vendor_application_code()
returns text
language plpgsql
as $$
declare
  v_code text;
begin
  loop
    v_code := 'VEN-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

    exit when not exists (
      select 1
      from public.vendor_applications
      where application_code = v_code
    );
  end loop;

  return v_code;
end;
$$;

create table if not exists public.vendor_applications (
  id uuid primary key default gen_random_uuid(),
  application_code text not null default public.generate_vendor_application_code(),
  business_name text not null,
  contact_name text not null,
  phone text not null,
  email text not null,
  campus text not null,
  operating_area text,
  cuisine_type text not null,
  business_description text,
  status public.vendor_application_status not null default 'pending',
  review_note text,
  linked_profile_id uuid references public.profiles (id) on delete set null,
  submitted_at timestamptz not null default timezone('utc', now()),
  reviewed_at timestamptz,
  approved_at timestamptz,
  action_needed_at timestamptz,
  rejected_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint vendor_applications_application_code_unique unique (application_code),
  constraint vendor_applications_email_format_check check (position('@' in email) > 1),
  constraint vendor_applications_status_timestamps_check check (
    (status = 'pending' and reviewed_at is null and approved_at is null and action_needed_at is null and rejected_at is null)
    or (status = 'approved' and reviewed_at is not null and approved_at is not null and action_needed_at is null and rejected_at is null)
    or (status = 'action_needed' and reviewed_at is not null and approved_at is null and action_needed_at is not null and rejected_at is null)
    or (status = 'rejected' and reviewed_at is not null and approved_at is null and action_needed_at is null and rejected_at is not null)
  )
);

create index if not exists idx_vendor_applications_status_updated_at
on public.vendor_applications (status, updated_at desc);

create index if not exists idx_vendor_applications_email_created_at
on public.vendor_applications (lower(email), created_at desc);

create index if not exists idx_vendor_applications_linked_profile_id
on public.vendor_applications (linked_profile_id)
where linked_profile_id is not null;

drop trigger if exists set_vendor_applications_updated_at on public.vendor_applications;
create trigger set_vendor_applications_updated_at
before update on public.vendor_applications
for each row
execute function public.set_updated_at();

alter table public.vendor_applications enable row level security;
alter table public.vendor_applications force row level security;

drop policy if exists vendor_applications_admin_select on public.vendor_applications;
create policy vendor_applications_admin_select
on public.vendor_applications
for select
using (public.is_admin());

drop policy if exists vendor_applications_admin_update on public.vendor_applications;
create policy vendor_applications_admin_update
on public.vendor_applications
for update
using (public.is_admin())
with check (public.is_admin());

create or replace function public.admin_review_vendor_application(
  p_application_id uuid,
  p_actor_profile_id uuid,
  p_status public.vendor_application_status,
  p_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_application public.vendor_applications%rowtype;
  v_now timestamptz := timezone('utc', now());
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_linked_profile_id uuid;
  v_effective_profile_id uuid;
  v_vendor_review_note text;
begin
  if p_status = 'pending' then
    raise exception 'pending is not a valid review decision';
  end if;

  if p_status = 'action_needed' and v_note is null then
    raise exception 'A review note is required when action is needed';
  end if;

  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can review vendor applications';
  end if;

  select *
  into v_application
  from public.vendor_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'vendor application not found: %', p_application_id;
  end if;

  select p.id
  into v_linked_profile_id
  from auth.users u
  join public.profiles p
    on p.id = u.id
  where p.role = 'vendor'
    and lower(coalesce(u.email, '')) = lower(v_application.email)
  order by p.created_at desc
  limit 1;

  v_effective_profile_id := coalesce(v_application.linked_profile_id, v_linked_profile_id);

  update public.vendor_applications
  set
    status = p_status,
    review_note = v_note,
    linked_profile_id = v_effective_profile_id,
    reviewed_at = v_now,
    approved_at = case when p_status = 'approved' then v_now else null end,
    action_needed_at = case when p_status = 'action_needed' then v_now else null end,
    rejected_at = case when p_status = 'rejected' then v_now else null end,
    updated_at = v_now
  where id = p_application_id;

  if v_effective_profile_id is not null then
    v_vendor_review_note := coalesce(
      v_note,
      case
        when p_status = 'approved' then format('Approved from vendor application %s.', v_application.application_code)
        when p_status = 'action_needed' then 'Additional vendor application details are required.'
        else 'Vendor application rejected.'
      end
    );

    insert into public.vendors (
      profile_id,
      is_approved,
      approved_at,
      rejected_at,
      review_note
    )
    values (
      v_effective_profile_id,
      p_status = 'approved',
      case when p_status = 'approved' then v_now else null end,
      case when p_status in ('action_needed', 'rejected') then v_now else null end,
      v_vendor_review_note
    )
    on conflict (profile_id) do update
    set
      is_approved = excluded.is_approved,
      approved_at = excluded.approved_at,
      rejected_at = excluded.rejected_at,
      review_note = excluded.review_note,
      updated_at = v_now;
  end if;

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'order_admin_action',
    p_target_table => 'vendor_applications',
    p_target_id => p_application_id,
    p_metadata => jsonb_build_object(
      'admin_action', 'review_vendor_application',
      'application_code', v_application.application_code,
      'previous_status', v_application.status,
      'new_status', p_status,
      'linked_profile_id', v_effective_profile_id,
      'note', v_note
    )
  );

  return jsonb_build_object(
    'id', p_application_id,
    'application_code', v_application.application_code,
    'status', p_status,
    'linked_profile_id', v_effective_profile_id
  );
end;
$$;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(new.raw_user_meta_data ->> 'role', 'student');
  v_normalized_role public.profile_role;
  v_vendor_application public.vendor_applications%rowtype;
  v_vendor_review_note text;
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

    select *
    into v_vendor_application
    from public.vendor_applications
    where lower(email) = lower(coalesce(new.email, ''))
    order by
      case status
        when 'approved' then 0
        when 'action_needed' then 1
        when 'pending' then 2
        when 'rejected' then 3
        else 4
      end,
      reviewed_at desc nulls last,
      submitted_at desc nulls last,
      created_at desc nulls last
    limit 1;

    if found then
      update public.vendor_applications
      set
        linked_profile_id = new.id,
        updated_at = timezone('utc', now())
      where id = v_vendor_application.id;

      v_vendor_review_note := coalesce(
        nullif(btrim(coalesce(v_vendor_application.review_note, '')), ''),
        case
          when v_vendor_application.status = 'approved' then format('Approved from vendor application %s.', v_vendor_application.application_code)
          when v_vendor_application.status = 'action_needed' then 'Additional vendor application details are required.'
          when v_vendor_application.status = 'rejected' then 'Vendor application rejected.'
          else null
        end
      );

      if v_vendor_application.status = 'approved' then
        update public.vendors
        set
          is_approved = true,
          approved_at = coalesce(v_vendor_application.approved_at, timezone('utc', now())),
          rejected_at = null,
          review_note = v_vendor_review_note,
          updated_at = timezone('utc', now())
        where profile_id = new.id;
      elsif v_vendor_application.status in ('action_needed', 'rejected') then
        update public.vendors
        set
          is_approved = false,
          approved_at = null,
          rejected_at = coalesce(v_vendor_application.action_needed_at, v_vendor_application.rejected_at, timezone('utc', now())),
          review_note = v_vendor_review_note,
          updated_at = timezone('utc', now())
        where profile_id = new.id;
      end if;
    end if;
  elsif v_normalized_role = 'rider' then
    insert into public.riders (profile_id)
    values (new.id)
    on conflict (profile_id) do nothing;
  end if;

  return new;
end;
$$;

commit;
