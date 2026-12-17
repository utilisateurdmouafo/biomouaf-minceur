begin;
select plan(12);

insert into boutiques (id, name, city) values
  ('00000000-0000-0000-0000-00000000d0b1', 'B1', 'Yaoundé'), ('00000000-0000-0000-0000-00000000d0b2', 'B2', 'Douala');
insert into delivery_zones (id, city, name, fee_fcfa, boutique_id) values
  ('00000000-0000-0000-0000-00000000d0e1', 'Yaoundé', 'Zone d', 0, '00000000-0000-0000-0000-00000000d0b1');
insert into pickup_points (id, city, name, boutique_id) values ('00000000-0000-0000-0000-00000000d0a1', 'Yaoundé', 'PR d', '00000000-0000-0000-0000-00000000d0b1');
insert into products (id, slug, name_fr, name_en, price_fcfa) values ('00000000-0000-0000-0000-00000000d0f1', 'test-d', 'D', 'D', 1000);
insert into stock (product_id, boutique_id, qty) values ('00000000-0000-0000-0000-00000000d0f1', '00000000-0000-0000-0000-00000000d0b1', 10);
insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-00000000d0c1', '237696000001'),  -- client
  ('00000000-0000-0000-0000-00000000d0a2', '237696000002'),  -- boutique B1
  ('00000000-0000-0000-0000-00000000d0a3', '237696000003'),  -- boutique B2
  ('00000000-0000-0000-0000-00000000d0d1', '237696000004');  -- livreur
update profiles set role = 'boutique', boutique_id = '00000000-0000-0000-0000-00000000d0b1' where id = '00000000-0000-0000-0000-00000000d0a2';
update profiles set role = 'boutique', boutique_id = '00000000-0000-0000-0000-00000000d0b2' where id = '00000000-0000-0000-0000-00000000d0a3';
update profiles set role = 'livreur', available = true, full_name = 'Livreur D' where id = '00000000-0000-0000-0000-00000000d0d1';

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000d0c1","role":"authenticated"}';
create temp table t_orders as select
  place_order('[{"product_id":"00000000-0000-0000-0000-00000000d0f1","qty":1}]', 'livraison', null, '00000000-0000-0000-0000-00000000d0e1', 'Q', 'Adr', '+237696000001', 'orange', 'D-LIV-1') as liv,
  place_order('[{"product_id":"00000000-0000-0000-0000-00000000d0f1","qty":1}]', 'retrait', '00000000-0000-0000-0000-00000000d0a1', null, null, null, '+237696000001', 'mtn', 'D-RET-1') as ret;
grant select on t_orders to authenticated;

select throws_ok($$ select validate_payment((select liv from t_orders)) $$, 'P0001', 'action réservée à la boutique', 'un client ne valide pas son propre paiement');

-- Boutique B2 : autre boutique
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000d0a3","role":"authenticated"}';
select throws_ok($$ select validate_payment((select liv from t_orders)) $$, 'P0001', 'action réservée à la boutique', 'une boutique ne valide pas une commande d''une autre boutique');
select is((select count(*)::int from orders where id = (select liv from t_orders)), 0, 'une boutique ne lit pas les commandes d''une autre');

-- Boutique B1
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000d0a2","role":"authenticated"}';
select throws_ok($$ select assign_livreur((select liv from t_orders), '00000000-0000-0000-0000-00000000d0d1') $$, 'P0001', 'la commande doit être payée',
  'attribuer un livreur est refusé tant que la commande n''est pas payée');
select lives_ok($$ select validate_payment((select liv from t_orders)) $$, 'la boutique valide le paiement');
select is((select status from orders where id = (select liv from t_orders)), 'payee', '→ payée');
select is((select count(*)::int from list_available_livreurs()), 1, 'la boutique voit le livreur disponible');
select lives_ok($$ select assign_livreur((select liv from t_orders), '00000000-0000-0000-0000-00000000d0d1') $$, 'attribution au livreur');
select is((select status from orders where id = (select liv from t_orders)), 'attribuee', '→ attribuée');

select lives_ok($$ select reject_payment((select ret from t_orders), 'Code introuvable') $$, 'refus d''un paiement');
select is((select status || ':' || payment_rejection_reason from orders where id = (select ret from t_orders)), 'paiement_refuse:Code introuvable', '→ paiement refusé avec motif');

reset role;
select is((select count(*)::int from order_events where order_id = (select liv from t_orders)), 4, 'chaque étape est historisée (dont « en attente de paiement »)');

select * from finish();
rollback;
