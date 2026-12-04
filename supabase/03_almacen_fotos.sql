-- =====================================================================
-- Bloom · Almacén de fotos y PDF (Supabase Storage)
-- Carpeta por negocio: media/<business_id>/...
-- Lectura pública (la web las muestra); solo propietario y encargado suben o borran.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 10485760,
        array['image/webp', 'image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists media_select on storage.objects;
create policy media_select on storage.objects for select to authenticated using (
  bucket_id = 'media'
  and case when (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
           then public.has_role(((storage.foldername(name))[1])::uuid) else false end);

drop policy if exists media_insert on storage.objects;
create policy media_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'media'
  and case when (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
           then public.is_editor(((storage.foldername(name))[1])::uuid) else false end);

drop policy if exists media_update on storage.objects;
create policy media_update on storage.objects for update to authenticated using (
  bucket_id = 'media'
  and case when (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
           then public.is_editor(((storage.foldername(name))[1])::uuid) else false end);

drop policy if exists media_delete on storage.objects;
create policy media_delete on storage.objects for delete to authenticated using (
  bucket_id = 'media'
  and case when (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
           then public.is_editor(((storage.foldername(name))[1])::uuid) else false end);
