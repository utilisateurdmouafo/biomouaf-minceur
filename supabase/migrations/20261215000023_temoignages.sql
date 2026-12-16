-- Témoignages avant/après (16/12, demande de Dario) sur les thés et tous les produits minceur.
-- Photos dans un espace PRIVÉ : seules celles d'un témoignage validé deviennent lisibles (liens signés à durée limitée).
-- Rien n'est publié sans consentement explicite et sans validation par le gérant ou la diététicienne principale.

create or replace function public.testimonials_allowed(p_product uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.products p left join public.categories c on c.id = p.category_id
    where p.id = p_product
      and (c.slug = 'minceur' or p.name_fr ~* '\m(thé|the|tisane|tea)\M' or p.name_en ~* '\m(tea)\M')
  )
$$;

create or replace function public.is_moderator() returns boolean
language sql stable as $$ select coalesce(public.auth_role(), '') in ('gerant', 'dieteticienne_principale') $$;

-- La cliente a-t-elle acheté (et payé) ce produit ?
create or replace function public.has_bought(p_product uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.orders o join public.order_items i on i.order_id = o.id
    where o.client_id = auth.uid() and i.product_id = p_product
      and o.status not in ('paiement_a_verifier', 'paiement_refuse', 'annulee')
  )
$$;

create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 40),
  city text not null default '' check (length(city) <= 60),
  duration text not null check (length(trim(duration)) between 1 and 40),
  body text not null check (length(trim(body)) between 10 and 600),
  before_path text not null,
  after_path text not null,
  privacy text not null default 'entiere' check (privacy in ('entiere', 'visage_floute', 'corps')),
  consent boolean not null check (consent),
  consent_at timestamptz not null default now(),
  status text not null default 'en_attente' check (status in ('en_attente', 'valide', 'refuse')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  -- les photos sont rangées dans le dossier de la cliente
  check (before_path like client_id::text || '/%' and after_path like client_id::text || '/%')
);
create index on public.testimonials (product_id, status);
alter table public.testimonials enable row level security;

-- Tout le monde voit les témoignages validés ; la cliente voit les siens ; la modération voit tout.
create policy testimonials_read on public.testimonials for select
  using (status = 'valide' or client_id = auth.uid() or public.is_moderator());
-- Une cliente qui a acheté le produit propose un témoignage, toujours « en attente ».
create policy testimonials_insert on public.testimonials for insert to authenticated
  with check (client_id = auth.uid() and status = 'en_attente' and reviewed_by is null
    and public.testimonials_allowed(product_id) and public.has_bought(product_id));
create policy testimonials_moderate on public.testimonials for update to authenticated
  using (public.is_moderator()) with check (public.is_moderator());
create policy testimonials_delete on public.testimonials for delete to authenticated
  using (public.is_moderator() or (client_id = auth.uid() and status <> 'valide'));

grant select on public.testimonials to anon, authenticated;
grant select, insert, update, delete on public.testimonials to service_role;
grant insert, delete on public.testimonials to authenticated;
grant update (status, reviewed_by, reviewed_at) on public.testimonials to authenticated;

-- Nombre de témoignages validés par produit (petit indicateur sur la carte)
create or replace function public.testimonial_counts() returns table (product_id uuid, n bigint)
language sql stable security definer set search_path = public as $$
  select product_id, count(*) from public.testimonials where status = 'valide' group by product_id
$$;
revoke all on function public.testimonial_counts() from public;
grant execute on function public.testimonial_counts() to anon, authenticated;
grant execute on function public.testimonials_allowed(uuid) to anon, authenticated;
grant execute on function public.has_bought(uuid) to authenticated;
grant execute on function public.is_moderator() to anon, authenticated;

-- Espace privé pour les photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('temoignages', 'temoignages', false, 5242880, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do update set public = false;

create policy temoignages_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'temoignages' and (storage.foldername(name))[1] = auth.uid()::text);
create policy temoignages_read on storage.objects for select
  using (bucket_id = 'temoignages' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_moderator()
    or exists (select 1 from public.testimonials t where t.status = 'valide' and name in (t.before_path, t.after_path))
  ));
create policy temoignages_delete on storage.objects for delete to authenticated
  using (bucket_id = 'temoignages' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_moderator()));
