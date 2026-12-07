-- Launcher icons of the banking apps a user's wallets link, so the web draws a linked wallet with its
-- app's icon as the phone does. The phone uploads each as `{userId}/{android package}.png` (96 px at
-- most); both apps read it through signed links. Until this runs, both apps show the type glyph.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('app-icons', 'app-icons', false, 262144, array['image/png']::text[])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "app_icons_select_own" on storage.objects;
drop policy if exists "app_icons_insert_own" on storage.objects;
drop policy if exists "app_icons_update_own" on storage.objects;
drop policy if exists "app_icons_delete_own" on storage.objects;

create policy "app_icons_select_own"
on storage.objects for select
to authenticated
using (
  bucket_id = 'app-icons'
  and split_part(name, '/', 1) = (select auth.uid())::text
);

create policy "app_icons_insert_own"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'app-icons'
  and split_part(name, '/', 1) = (select auth.uid())::text
);

create policy "app_icons_update_own"
on storage.objects for update
to authenticated
using (
  bucket_id = 'app-icons'
  and split_part(name, '/', 1) = (select auth.uid())::text
)
with check (
  bucket_id = 'app-icons'
  and split_part(name, '/', 1) = (select auth.uid())::text
);

create policy "app_icons_delete_own"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'app-icons'
  and split_part(name, '/', 1) = (select auth.uid())::text
);
