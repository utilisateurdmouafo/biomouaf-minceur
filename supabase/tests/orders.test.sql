begin;
select plan(12);

insert into boutiques (id, name, city) values ('00000000-0000-0000-0000-00000000b0b1', 'B test', 'Yaoundé');
insert into delivery_zones (id, city, name, fee_fcfa, boutique_id) values
  ('00000000-0000-0000-0000-00000000b0e1', 'Yaoundé', 'Zone test pgTAP', 1000, '00000000-0000-0000-0000-00000000b0b1');
insert into zone_quarters (zone_id, quarter) values ('00000000-0000-0000-0000-00000000b0e1', 'Odza');
insert into pickup_points (id, city, name, boutique_id) values
  ('00000000-0000-0000-0000-00000000b0a1', 'Yaoundé', 'Retrait test', '00000000-0000-0000-0000-00000000b0b1');
insert into products (id, slug, name_fr, name_en, price_fcfa) values
  ('00000000-0000-0000-0000-00000000b0f1', 'test-dernier', 'Dernier', 'Last', 10000);
insert into stock (product_id, boutique_id, qty) values
  ('00000000-0000-0000-0000-00000000b0f1', '00000000-0000-0000-0000-00000000b0b1', 1);
insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-00000000b0c1', '237698000001'),
  ('00000000-0000-0000-0000-00000000b0c2', '237698000002');

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000b0c1","role":"authenticated"}';

select lives_ok($$ select place_order('[{"product_id":"00000000-0000-0000-0000-00000000b0f1","qty":1}]'::jsonb,
  'livraison', null, '00000000-0000-0000-0000-00000000b0e1', 'Odza', 'Rue 1', '+237698000001', 'orange', 'TX-AAA-1') $$,
  'un client passe commande en livraison');

select is((select total_fcfa from orders where payment_code = 'TX-AAA-1'), 11000, 'total = produits + frais de la zone');
select is((select status from orders where payment_code = 'TX-AAA-1'), 'paiement_a_verifier', 'statut initial : paiement à vérifier');
select is((select boutique_id from orders where payment_code = 'TX-AAA-1'), '00000000-0000-0000-0000-00000000b0b1'::uuid, 'rattachée à la boutique de la zone');

reset role;
select is((select qty from stock where product_id = '00000000-0000-0000-0000-00000000b0f1'), 0, 'le stock est décrémenté');
update stock set qty = 5 where product_id = '00000000-0000-0000-0000-00000000b0f1';
set local role authenticated;

select throws_ok($$ select place_order('[{"product_id":"00000000-0000-0000-0000-00000000b0f1","qty":1}]'::jsonb,
  'retrait', '00000000-0000-0000-0000-00000000b0a1', null, null, null, '+237698000001', 'mtn', ' tx-aaa-1 ') $$,
  '23505', null, 'le même code de transaction (même écrit autrement) est refusé pour une seconde commande');

select throws_ok($$ select place_order('[{"product_id":"00000000-0000-0000-0000-00000000b0f1","qty":9}]'::jsonb,
  'retrait', '00000000-0000-0000-0000-00000000b0a1', null, null, null, '+237698000001', 'mtn', 'TX-BBB-2') $$,
  'P0001', 'stock insuffisant', 'commande refusée si le stock ne suffit pas');

select throws_ok($$ select place_order('[]'::jsonb, 'retrait', '00000000-0000-0000-0000-00000000b0a1', null, null, null, '+237698000001', 'mtn', 'TX-CCC-3') $$,
  'P0001', 'panier vide', 'panier vide refusé');

select throws_ok($$ insert into orders (client_id, boutique_id, mode, total_fcfa, status) values
  ('00000000-0000-0000-0000-00000000b0c1', '00000000-0000-0000-0000-00000000b0b1', 'retrait', 1, 'payee') $$,
  '42501', null, 'un client ne peut pas écrire directement une commande');

select lives_ok($$ select place_order('[{"product_id":"00000000-0000-0000-0000-00000000b0f1","qty":2}]'::jsonb,
  'retrait', '00000000-0000-0000-0000-00000000b0a1', null, null, null, '+237698000001', 'mtn', 'TX-DDD-4') $$,
  'commande en retrait');
select is((select delivery_fee_fcfa from orders where payment_code = 'TX-DDD-4'), 0, 'pas de frais en retrait');

-- Un autre client ne voit pas ces commandes
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000b0c2","role":"authenticated"}';
select is((select count(*)::int from orders), 0, 'un client ne lit pas les commandes des autres');

select * from finish();
rollback;
