begin;
select plan(7);

insert into boutiques (id, name, city) values ('00000000-0000-0000-0000-0000000090b1', 'B promo', 'Yaoundé');
insert into pickup_points (id, city, name, boutique_id) values
  ('00000000-0000-0000-0000-0000000090a1', 'Yaoundé', 'Retrait promo', '00000000-0000-0000-0000-0000000090b1');
insert into products (id, slug, name_fr, name_en, price_fcfa, promo_percent, is_new) values
  ('00000000-0000-0000-0000-0000000090f1', 'test-promo', 'Promo', 'Promo', 12500, 20, true),
  ('00000000-0000-0000-0000-0000000090f2', 'test-plein', 'Plein', 'Full', 4500, 0, false);
insert into stock (product_id, boutique_id, qty) values
  ('00000000-0000-0000-0000-0000000090f1', '00000000-0000-0000-0000-0000000090b1', 5),
  ('00000000-0000-0000-0000-0000000090f2', '00000000-0000-0000-0000-0000000090b1', 5);
insert into auth.users (id, phone) values ('00000000-0000-0000-0000-0000000090c1', '237698009001');

select is((select sale_price_fcfa from products where slug = 'test-promo'), 10000, '-20 % sur 12 500 = 10 000');
select is((select sale_price_fcfa from products where slug = 'test-plein'), 4500, 'sans promo : prix normal');
update products set promo_percent = 15 where slug = 'test-plein';
select is((select sale_price_fcfa from products where slug = 'test-plein'), 3850, '-15 % sur 4 500 = 3 825, arrondi aux 50 FCFA : 3 850');
select throws_ok($$ update products set promo_percent = 95 where slug = 'test-plein' $$, '23514', null, 'pas de promo au-delà de 90 %');
update products set promo_percent = 0 where slug = 'test-plein';

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000090c1","role":"authenticated"}';
select lives_ok($$ select place_order('[{"product_id":"00000000-0000-0000-0000-0000000090f1","qty":2},{"product_id":"00000000-0000-0000-0000-0000000090f2","qty":1}]'::jsonb,
  'retrait', '00000000-0000-0000-0000-0000000090a1', null, null, null, '+237698009001', 'orange', 'TX-PROMO-1') $$, 'commande avec un produit en promo');
reset role;
select is((select total_fcfa from orders where payment_code = 'TX-PROMO-1'), 2 * 10000 + 4500, 'la commande prend le prix réduit, calculé par la base');
select is((select unit_price_fcfa from order_items oi join orders o on o.id = oi.order_id where o.payment_code = 'TX-PROMO-1' and oi.name = 'Promo'), 10000, 'prix unitaire enregistré = prix réduit');

select * from finish();
rollback;
