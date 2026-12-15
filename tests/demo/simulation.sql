-- Simulation locale pour les captures (jamais en production) : un catalogue qui ressemble au vrai,
-- avec promos, nouveautés et ventes, pour voir le rendu de la vitrine.
update products set active = false where slug like 'produit-demo-%';
with c as (select slug, id from categories),
p(slug, name_fr, name_en, price, pct, espace, img, pos, age) as (values
  ('simu-pack-ventre-plat', 'Pack Ventre Plat Spécial Promo', 'Flat Belly Special Pack', 15000, 20, 'minceur', 'simu-tisane-detox', 1, 90),
  ('simu-cafe-vert', 'Gélules Coupe-Faim au Café Vert', 'Green Coffee Appetite Capsules', 10000, 0, 'minceur', 'simu-gelules-coupe-faim', 2, 5),
  ('simu-slim-green', 'Slim Green Coffee', 'Slim Green Coffee', 9000, 15, 'minceur', 'simu-gelules-coupe-faim', 3, 90),
  ('simu-tisane', 'Tisane Détox Ventre Plat', 'Flat Belly Detox Tea', 7500, 0, 'minceur', 'simu-tisane-detox', 4, 90),
  ('simu-collagene', 'Collagène éclaircissant & Vitamine C', 'Brightening Collagen & Vitamin C', 10000, 10, 'beauty', 'simu-collagene-vitamine-c', 5, 90),
  ('simu-omega', 'Oméga-3', 'Omega-3', 12000, 0, 'sante', 'p2', 6, 90),
  ('simu-q10', 'Coenzyme Q10', 'Coenzyme Q10', 15000, 0, 'sante', 'p3', 7, 3),
  ('simu-programme', 'Programme Minceur & Équilibre Métabolique', 'Slimming & Metabolic Balance Programme', 25000, 0, 'minceur', 'simu-tisane-detox', 8, 90),
  ('simu-perruque', 'Perruque noire longue ondulée', 'Long wavy black wig', 45000, 0, 'beauty-hair', 'p4', 9, 90),
  ('simu-corde', 'Corde à sauter lestée', 'Weighted jump rope', 6000, 0, 'fitness', 'p1', 10, 90)
)
insert into products (slug, name_fr, name_en, desc_fr, desc_en, price_fcfa, promo_percent, category_id, position, active, created_at)
select p.slug, p.name_fr, p.name_en, 'Produit de simulation pour les captures.', 'Simulation product.', p.price, p.pct, c.id, p.pos, true, now() - make_interval(days => p.age)
from p join c on c.slug = p.espace
on conflict (slug) do nothing;
insert into product_images (product_id, url, position)
select pr.id, '/demo/' || case
    when pr.slug in ('simu-pack-ventre-plat','simu-tisane','simu-programme') then 'simu-tisane-detox.webp'
    when pr.slug in ('simu-cafe-vert','simu-slim-green') then 'simu-gelules-coupe-faim.webp'
    when pr.slug = 'simu-collagene' then 'simu-collagene-vitamine-c.webp'
    when pr.slug = 'simu-omega' then 'p2-1.webp' when pr.slug = 'simu-q10' then 'p3-1.webp'
    when pr.slug = 'simu-perruque' then 'p4-1.webp' else 'p1-1.webp' end, 0
from products pr where pr.slug like 'simu-%' and not exists (select 1 from product_images i where i.product_id = pr.id);
-- deuxième photo pour montrer le glissement et les points
insert into product_images (product_id, url, position)
select pr.id, '/demo/simu-collagene-vitamine-c.webp', 1 from products pr
where pr.slug in ('simu-pack-ventre-plat','simu-cafe-vert') and not exists (select 1 from product_images i where i.product_id = pr.id and i.position = 1);
insert into stock (product_id, boutique_id, qty)
select pr.id, b.id, 20 from products pr cross join boutiques b where pr.slug like 'simu-%' on conflict do nothing;
-- Top vente forcé sur un produit (les vraies ventes le donnent aussi automatiquement)
update products set is_top = true where slug in ('simu-omega', 'simu-perruque');
