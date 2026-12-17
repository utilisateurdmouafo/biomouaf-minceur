begin;
select plan(10);

insert into boutiques (id, name, city) values ('00000000-0000-0000-0000-00000000c0b1', 'B pay', 'Yaoundé');
insert into pickup_points (id, city, name, boutique_id) values
  ('00000000-0000-0000-0000-00000000c0a1', 'Yaoundé', 'Retrait pay', '00000000-0000-0000-0000-00000000c0b1');
insert into products (id, slug, name_fr, name_en, price_fcfa) values
  ('00000000-0000-0000-0000-00000000c0f1', 'test-pay', 'Pay', 'Pay', 5000);
insert into stock (product_id, boutique_id, qty) values ('00000000-0000-0000-0000-00000000c0f1', '00000000-0000-0000-0000-00000000c0b1', 3);
insert into auth.users (id, phone) values ('00000000-0000-0000-0000-00000000c0c1', '237698100001'), ('00000000-0000-0000-0000-00000000c0c2', '237698100002');
update profiles set role = 'boutique', boutique_id = '00000000-0000-0000-0000-00000000c0b1' where id = '00000000-0000-0000-0000-00000000c0c2';

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000c0c1","role":"authenticated"}';
create temp table t_o as select place_order('[{"product_id":"00000000-0000-0000-0000-00000000c0f1","qty":1}]'::jsonb,
  'retrait', '00000000-0000-0000-0000-00000000c0a1', null, null, null, '+237698100001', null, null) as id;

select is((select status from orders where id = (select id from t_o)), 'attente_paiement', 'sans code : commande enregistrée « en attente de paiement »');
select is((select total_fcfa from orders where id = (select id from t_o)), 5000, 'le montant est fixé');
reset role;
select is((select qty from stock where product_id = '00000000-0000-0000-0000-00000000c0f1'), 2, 'le produit est réservé');
select is((select count(*)::int from notifications where user_id = '00000000-0000-0000-0000-00000000c0c2' and kind = 'commande_nouvelle'), 0, 'pas encore « paiement à vérifier »');
select is((select count(*)::int from notifications where user_id = '00000000-0000-0000-0000-00000000c0c2' and kind = 'commande_attente'), 1, 'la boutique est prévenue dès la commande (en attente de paiement)');
set local role authenticated;

select lives_ok($$ select resubmit_payment((select id from t_o), 'orange', 'pp241217.0930.a12345') $$, 'la cliente donne son code ensuite');
select is((select status || ':' || payment_code from orders where id = (select id from t_o)), 'paiement_a_verifier:PP241217.0930.A12345', 'commande à vérifier, code normalisé');
reset role;
select is((select (payload->>'total')::int from notifications where user_id = '00000000-0000-0000-0000-00000000c0c2' and kind = 'commande_nouvelle'), 5000,
  'la boutique est prévenue avec le bon montant');

-- une commande jamais payée depuis plus de 24 h est annulée et son stock rendu
insert into orders (id, client_id, boutique_id, mode, pickup_point_id, total_fcfa, status, created_at) values
  ('00000000-0000-0000-0000-00000000c0d1', '00000000-0000-0000-0000-00000000c0c1', '00000000-0000-0000-0000-00000000c0b1', 'retrait',
   '00000000-0000-0000-0000-00000000c0a1', 5000, 'attente_paiement', now() - interval '25 hours');
insert into order_items (order_id, product_id, name, unit_price_fcfa, qty) values ('00000000-0000-0000-0000-00000000c0d1', '00000000-0000-0000-0000-00000000c0f1', 'Pay', 5000, 1);
select public.expire_unpaid_orders();
select is((select status from orders where id = '00000000-0000-0000-0000-00000000c0d1'), 'annulee', 'commande non payée depuis 24 h : annulée');
select is((select qty from stock where product_id = '00000000-0000-0000-0000-00000000c0f1'), 3, 'son stock est rendu');

select * from finish();
rollback;
