-- Tâche 11 : photos des produits dans Supabase Storage (lecture publique, écriture gérant)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produits', 'produits', true, 5242880, array['image/webp','image/jpeg','image/png'])
on conflict (id) do update set public = true;

create policy produits_photos_write on storage.objects for insert to authenticated
  with check (bucket_id = 'produits' and public.auth_role() = 'gerant');
create policy produits_photos_update on storage.objects for update to authenticated
  using (bucket_id = 'produits' and public.auth_role() = 'gerant');
create policy produits_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'produits' and public.auth_role() = 'gerant');
create policy produits_photos_read on storage.objects for select
  using (bucket_id = 'produits');
