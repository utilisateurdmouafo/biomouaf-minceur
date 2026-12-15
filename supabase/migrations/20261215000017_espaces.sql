-- Espaces de la boutique (catégories) : Minceur, Santé, Beauty, Fitness, Beauty Hair. Gérables par le gérant.
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_fr text not null,
  name_en text not null,
  desc_fr text not null default '',
  desc_en text not null default '',
  position int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.categories enable row level security;
create policy categories_read on public.categories for select using (active or public.auth_role() = 'gerant');
create policy categories_write on public.categories for all
  using (public.auth_role() = 'gerant') with check (public.auth_role() = 'gerant');
grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;

alter table public.products add column category_id uuid references public.categories(id) on delete set null;
create index products_category_idx on public.products(category_id);

insert into public.categories (slug, name_fr, name_en, desc_fr, desc_en, position) values
  ('minceur', 'Biomouaf Minceur', 'Biomouaf Slimming', 'Solutions pour la perte de poids et le ventre plat.', 'Weight loss and flat tummy solutions.', 1),
  ('sante', 'Biomouaf Santé', 'Biomouaf Health', 'Compléments alimentaires pour la santé : magnésium, potassium, calcium, fer…', 'Health supplements: magnesium, potassium, calcium, iron…', 2),
  ('beauty', 'Biomouaf Beauty', 'Biomouaf Beauty', 'Compléments pour la peau : collagène, glutathion, vitamine C…', 'Skin supplements: collagen, glutathione, vitamin C…', 3),
  ('fitness', 'Biomouaf Fitness', 'Biomouaf Fitness', 'Appareils et accessoires de sport.', 'Sports equipment and accessories.', 4),
  ('beauty-hair', 'Biomouaf Beauty Hair', 'Biomouaf Beauty Hair', 'Perruques et cheveux.', 'Wigs and hair.', 5);
