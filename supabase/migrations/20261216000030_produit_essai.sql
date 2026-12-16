-- 16/12 : produit pour l'essai réel de lancement (petits paiements réels). Suffixe « Test » (règle de Dario).
-- À cacher (décocher « Visible ») le jour du lancement, en gardant ses commandes.
insert into public.products (slug, name_fr, name_en, desc_fr, desc_en, price_fcfa, active, position, category_id)
select 'produit-essai-test', 'Produit d''essai Test', 'Trial product Test',
  'Produit réservé à l''essai du site avant le lancement : il sert à payer de petits montants réels. Ne pas commander.',
  'Product reserved for testing the site before launch. Please do not order.',
  100, true, 9999, (select id from public.categories where slug = 'minceur')
where not exists (select 1 from public.products where slug = 'produit-essai-test');

insert into public.stock (product_id, boutique_id, qty)
select p.id, b.id, 5 from public.products p cross join public.boutiques b
where p.slug = 'produit-essai-test'
on conflict (product_id, boutique_id) do nothing;
