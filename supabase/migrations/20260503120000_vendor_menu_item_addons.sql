alter table public.vendor_menu_items
add column if not exists addons jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'vendor_menu_items_addons_is_array'
  ) then
    alter table public.vendor_menu_items
    add constraint vendor_menu_items_addons_is_array
    check (jsonb_typeof(addons) = 'array');
  end if;
end $$;
