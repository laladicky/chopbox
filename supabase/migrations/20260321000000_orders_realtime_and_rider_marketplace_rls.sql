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

drop policy if exists orders_select_participant_or_admin on public.orders;
create policy orders_select_participant_or_admin
on public.orders
for select
using (
  student_profile_id = auth.uid()
  or vendor_profile_id = auth.uid()
  or rider_profile_id = auth.uid()
  or (
    status = 'ready_for_pickup'
    and rider_profile_id is null
    and exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'rider'
    )
  )
  or public.is_admin()
);

commit;
