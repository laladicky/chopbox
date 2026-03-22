begin;

drop policy if exists profiles_select_order_participants on public.profiles;
create policy profiles_select_order_participants
on public.profiles
for select
using (
  exists (
    select 1
    from public.orders o
    where (
      o.student_profile_id = public.profiles.id
      or o.vendor_profile_id = public.profiles.id
      or o.rider_profile_id = public.profiles.id
    )
    and (
      o.student_profile_id = auth.uid()
      or o.vendor_profile_id = auth.uid()
      or o.rider_profile_id = auth.uid()
    )
  )
);

commit;
