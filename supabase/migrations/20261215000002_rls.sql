-- Tâche 1 : règles d'accès par rôle
alter table public.profiles enable row level security;
alter table public.boutiques enable row level security;
alter table public.pickup_points enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.stock enable row level security;

-- profiles
create policy profiles_select_self on public.profiles for select
  using (id = auth.uid() or public.auth_role() = 'gerant');
create policy profiles_update_self on public.profiles for update
  using (id = auth.uid() or public.auth_role() = 'gerant');

-- boutiques, points de retrait : publics en lecture, gérant en écriture
create policy boutiques_read on public.boutiques for select using (true);
create policy boutiques_write on public.boutiques for all
  using (public.auth_role() = 'gerant') with check (public.auth_role() = 'gerant');

create policy pickup_read on public.pickup_points for select using (active or public.auth_role() = 'gerant');
create policy pickup_write on public.pickup_points for all
  using (public.auth_role() = 'gerant') with check (public.auth_role() = 'gerant');

-- produits
create policy products_read on public.products for select
  using (active or public.auth_role() = 'gerant');
create policy products_write on public.products for all
  using (public.auth_role() = 'gerant') with check (public.auth_role() = 'gerant');

create policy images_read on public.product_images for select
  using (exists (select 1 from public.products p where p.id = product_id
                 and (p.active or public.auth_role() = 'gerant')));
create policy images_write on public.product_images for all
  using (public.auth_role() = 'gerant') with check (public.auth_role() = 'gerant');

-- stock : sa boutique, ou le gérant
create policy stock_read on public.stock for select
  using (public.auth_role() = 'gerant'
         or (public.auth_role() = 'boutique' and boutique_id = public.auth_boutique()));
create policy stock_write on public.stock for all
  using (public.auth_role() = 'gerant'
         or (public.auth_role() = 'boutique' and boutique_id = public.auth_boutique()))
  with check (public.auth_role() = 'gerant'
         or (public.auth_role() = 'boutique' and boutique_id = public.auth_boutique()));

grant usage on schema public to anon, authenticated;
grant select on public.boutiques, public.pickup_points, public.products, public.product_images to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
