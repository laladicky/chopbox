begin;

create table if not exists public.push_device_tokens (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role public.profile_role not null,
  install_scope text not null,
  fcm_token text not null,
  notifications_enabled boolean not null default true,
  user_agent text,
  last_seen_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint push_device_tokens_install_scope_check
    check (install_scope in ('/student', '/vendor', '/rider', '/admin'))
);

create unique index if not exists idx_push_device_tokens_profile_scope
  on public.push_device_tokens (profile_id, install_scope);

create index if not exists idx_push_device_tokens_role_enabled
  on public.push_device_tokens (role, notifications_enabled, last_seen_at desc);

drop trigger if exists set_push_device_tokens_updated_at on public.push_device_tokens;
create trigger set_push_device_tokens_updated_at
before update on public.push_device_tokens
for each row
execute function public.set_updated_at();

alter table public.push_device_tokens enable row level security;
alter table public.push_device_tokens force row level security;

drop policy if exists push_device_tokens_select_own_or_admin on public.push_device_tokens;
create policy push_device_tokens_select_own_or_admin
on public.push_device_tokens
for select
using (
  profile_id = auth.uid()
  or public.is_admin()
);

drop policy if exists push_device_tokens_insert_own_or_admin on public.push_device_tokens;
create policy push_device_tokens_insert_own_or_admin
on public.push_device_tokens
for insert
with check (
  profile_id = auth.uid()
  or public.is_admin()
);

drop policy if exists push_device_tokens_update_own_or_admin on public.push_device_tokens;
create policy push_device_tokens_update_own_or_admin
on public.push_device_tokens
for update
using (
  profile_id = auth.uid()
  or public.is_admin()
)
with check (
  profile_id = auth.uid()
  or public.is_admin()
);

drop policy if exists push_device_tokens_delete_own_or_admin on public.push_device_tokens;
create policy push_device_tokens_delete_own_or_admin
on public.push_device_tokens
for delete
using (
  profile_id = auth.uid()
  or public.is_admin()
);

commit;
