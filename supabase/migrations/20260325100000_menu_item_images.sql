begin;

alter table public.vendor_menu_items
  add column if not exists image_url text;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'menu-item-images',
  'menu-item-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Menu item images are publicly readable" on storage.objects;
create policy "Menu item images are publicly readable"
on storage.objects
for select
using (bucket_id = 'menu-item-images');

drop policy if exists "Vendors can upload their own menu images" on storage.objects;
create policy "Vendors can upload their own menu images"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'menu-item-images'
  and auth.uid()::text = (storage.foldername(name))[1]
);

drop policy if exists "Vendors can update their own menu images" on storage.objects;
create policy "Vendors can update their own menu images"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'menu-item-images'
  and auth.uid()::text = (storage.foldername(name))[1]
)
with check (
  bucket_id = 'menu-item-images'
  and auth.uid()::text = (storage.foldername(name))[1]
);

drop policy if exists "Vendors can delete their own menu images" on storage.objects;
create policy "Vendors can delete their own menu images"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'menu-item-images'
  and auth.uid()::text = (storage.foldername(name))[1]
);

commit;
