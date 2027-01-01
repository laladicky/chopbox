-- Where each kitchen is, so riders see the real kitchen to drop-off distance.
-- Nullable: a kitchen with no location keeps the old zone estimate.
begin;

alter table public.vendors
  add column lat numeric(9,6),
  add column lng numeric(9,6),
  add constraint vendors_location_valid check (
    (lat is null and lng is null)
    or (lat is not null and lng is not null and lat between -90 and 90 and lng between -180 and 180)
  );

-- Vendors can't update their vendors row directly, so this saves only the location, only on their own row.
create function public.set_my_kitchen_location(p_lat numeric, p_lng numeric)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if auth.uid() is null then
    raise exception 'Please sign in again.';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'That location is not valid.';
  end if;

  update public.vendors v
  set lat = p_lat, lng = p_lng, updated_at = timezone('utc', now())
  from public.profiles p
  where v.profile_id = auth.uid() and p.id = v.profile_id and p.role = 'vendor';

  if not found then
    raise exception 'Only vendors can set a kitchen location.';
  end if;

  return jsonb_build_object('lat', round(p_lat, 6), 'lng', round(p_lng, 6));
end;
$$;

revoke all on function public.set_my_kitchen_location(numeric, numeric) from public, anon;
grant execute on function public.set_my_kitchen_location(numeric, numeric) to authenticated, service_role;

commit;
