begin;
select plan(7);

insert into boutiques (id, name, city) values ('00000000-0000-0000-0000-0000000091b1', 'B vitrine', 'Yaoundé');
insert into pickup_points (id, city, name, boutique_id) values
  ('00000000-0000-0000-0000-0000000091a1', 'Yaoundé', 'Retrait vitrine', '00000000-0000-0000-0000-0000000091b1');
insert into products (id, slug, name_fr, name_en, price_fcfa) values
  ('00000000-0000-0000-0000-0000000091f1', 'vitrine-a', 'A', 'A', 1000),
  ('00000000-0000-0000-0000-0000000091f2', 'vitrine-b', 'B', 'B', 1000),
  ('00000000-0000-0000-0000-0000000091f3', 'vitrine-c', 'C', 'C', 1000);
insert into auth.users (id, phone) values ('00000000-0000-0000-0000-0000000091c1', '237698009101');
insert into orders (id, client_id, boutique_id, mode, pickup_point_id, total_fcfa, status) values
  ('00000000-0000-0000-0000-0000000091d1', '00000000-0000-0000-0000-0000000091c1', '00000000-0000-0000-0000-0000000091b1', 'retrait', '00000000-0000-0000-0000-0000000091a1', 0, 'payee'),
  ('00000000-0000-0000-0000-0000000091d2', '00000000-0000-0000-0000-0000000091c1', '00000000-0000-0000-0000-0000000091b1', 'retrait', '00000000-0000-0000-0000-0000000091a1', 0, 'paiement_a_verifier');
insert into order_items (order_id, product_id, name, unit_price_fcfa, qty) values
  ('00000000-0000-0000-0000-0000000091d1', '00000000-0000-0000-0000-0000000091f1', 'A', 1000, 500),
  ('00000000-0000-0000-0000-0000000091d1', '00000000-0000-0000-0000-0000000091f2', 'B', 1000, 400),
  ('00000000-0000-0000-0000-0000000091d2', '00000000-0000-0000-0000-0000000091f3', 'C', 1000, 900);

set local role anon;
select is((select product_id from best_sellers(1)), '00000000-0000-0000-0000-0000000091f1'::uuid, 'le plus vendu passe en tête, visible sans connexion');
select is((select sold from best_sellers(2) where product_id = '00000000-0000-0000-0000-0000000091f2'), 400::bigint, 'quantités vendues additionnées');
select is((select count(*)::int from best_sellers(20) where product_id = '00000000-0000-0000-0000-0000000091f3'), 0, 'un paiement pas encore vérifié ne compte pas');
select is((select count(*)::int from orders), 0, 'les commandes elles-mêmes restent cachées');
select ok((select announcement_fr <> '' from settings), 'le bandeau d''annonce a un texte par défaut, lisible par tous');
reset role;
update products set active = false where id = '00000000-0000-0000-0000-0000000091f1';
select isnt((select product_id from best_sellers(1)), '00000000-0000-0000-0000-0000000091f1'::uuid, 'un produit masqué ne remonte pas');
update settings set featured_product_id = '00000000-0000-0000-0000-0000000091f2';
delete from order_items where product_id = '00000000-0000-0000-0000-0000000091f2';
delete from products where id = '00000000-0000-0000-0000-0000000091f2';
select is((select featured_product_id from settings), null, 'produit mis en avant effacé : la bannière revient au choix automatique');

select * from finish();
rollback;
