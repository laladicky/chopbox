begin;

alter table public.profiles
  add column if not exists phone text,
  add column if not exists campus text,
  add column if not exists hall_residence text,
  add column if not exists business_name text,
  add column if not exists business_description text,
  add column if not exists onboarding_completed_at timestamptz;

update public.profiles
set onboarding_completed_at = coalesce(onboarding_completed_at, created_at)
where onboarding_completed_at is null;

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

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_auth_user();

drop policy if exists profiles_update_own_or_admin on public.profiles;
create policy profiles_update_own_or_admin
on public.profiles
for update
using (
  id = auth.uid()
  or public.is_admin()
)
with check (
  id = auth.uid()
  or public.is_admin()
);

commit;
