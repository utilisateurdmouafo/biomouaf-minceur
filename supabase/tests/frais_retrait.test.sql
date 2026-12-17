begin;
select plan(5);
update settings set cashout_fee_mode = 'pourcent', cashout_fee_percent = 1.5, cashout_fee_min_fcfa = 50;
select is(cashout_fee(100), 50, 'petit montant : le minimum (50 F)');
select is(cashout_fee(26000), 400, '1,5 % de 26 000 = 390, arrondi à 400');
update settings set cashout_fee_mode = 'fixe', cashout_fee_fixed_fcfa = 300;
select is(cashout_fee(26000), 300, 'montant fixe');
update settings set cashout_fee_mode = 'pourcent';

insert into boutiques (id, name, city) values ('00000000-0000-0000-0000-00000000d0b1', 'B frais', 'Yaoundé');
insert into pickup_points (id, city, name, boutique_id) values ('00000000-0000-0000-0000-00000000d0a1', 'Yaoundé', 'Retrait frais', '00000000-0000-0000-0000-00000000d0b1');
insert into products (id, slug, name_fr, name_en, price_fcfa) values ('00000000-0000-0000-0000-00000000d0f1', 'test-frais', 'Frais', 'Fee', 26000);
insert into stock (product_id, boutique_id, qty) values ('00000000-0000-0000-0000-00000000d0f1', '00000000-0000-0000-0000-00000000d0b1', 2);
insert into auth.users (id, phone) values ('00000000-0000-0000-0000-00000000d0c1', '237698200001');
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000d0c1","role":"authenticated"}';
create temp table t_f as select place_order('[{"product_id":"00000000-0000-0000-0000-00000000d0f1","qty":1}]'::jsonb,
  'retrait', '00000000-0000-0000-0000-00000000d0a1', null, null, null, '+237698200001', null, null) as id;
select is((select cashout_fee_fcfa from orders where id = (select id from t_f)), 400, 'la commande garde ses frais de retrait');
select is((select total_fcfa from orders where id = (select id from t_f)), 26400, 'total = produits + frais de retrait');
select * from finish();
rollback;
