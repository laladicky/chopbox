begin;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
end
$$;

alter table public.profiles
  add column if not exists vehicle_type text,
  add column if not exists primary_campus_zone text;

alter table public.profiles
  drop constraint if exists profiles_vehicle_type_valid;

alter table public.profiles
  add constraint profiles_vehicle_type_valid
  check (
    vehicle_type is null
    or vehicle_type in ('bicycle', 'motorbike', 'on_foot')
  );

drop policy if exists riders_insert_own_pending_rider on public.riders;
create policy riders_insert_own_pending_rider
on public.riders
for insert
with check (
  profile_id = auth.uid()
  and is_verified = false
  and is_online = false
  and max_active_orders between 1 and 2
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'rider'
  )
);

commit;
