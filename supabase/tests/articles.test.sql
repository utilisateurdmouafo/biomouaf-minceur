begin;
select plan(5);

insert into boutiques (id, name, city) values ('00000000-0000-0000-0000-00000000c0b1', 'BC', 'Yaoundé'), ('00000000-0000-0000-0000-00000000c0b2', 'BX', 'Douala');
insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-00000000c0c1', '237693000001'),  -- cliente
  ('00000000-0000-0000-0000-00000000c0a1', '237693000002'),  -- boutique BC
  ('00000000-0000-0000-0000-00000000c0a2', '237693000003');  -- boutique BX
update profiles set role = 'boutique', boutique_id = '00000000-0000-0000-0000-00000000c0b1' where id = '00000000-0000-0000-0000-00000000c0a1';
update profiles set role = 'boutique', boutique_id = '00000000-0000-0000-0000-00000000c0b2' where id = '00000000-0000-0000-0000-00000000c0a2';
insert into pickup_points (id, city, name, boutique_id) values ('00000000-0000-0000-0000-00000000c0f1', 'Yaoundé', 'PC', '00000000-0000-0000-0000-00000000c0b1');
insert into orders (id, client_id, boutique_id, mode, pickup_point_id, total_fcfa)
values ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-00000000c0c1', '00000000-0000-0000-0000-00000000c0b1', 'retrait', '00000000-0000-0000-0000-00000000c0f1', 5000);
insert into order_items (order_id, product_id, name, unit_price_fcfa, qty)
select '00000000-0000-0000-0000-00000000c001', id, 'Article C', 5000, 1 from products limit 1;

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000c0a2","role":"authenticated"}';
select throws_ok($$ select set_item_availability('00000000-0000-0000-0000-00000000c001', (select product_id from order_items where order_id = '00000000-0000-0000-0000-00000000c001'), false) $$,
  'action réservée à la boutique', 'une autre boutique ne peut pas cocher les articles');

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000c0a1","role":"authenticated"}';
select lives_ok($$ select set_item_availability('00000000-0000-0000-0000-00000000c001', (select product_id from order_items where order_id = '00000000-0000-0000-0000-00000000c001'), true) $$, 'la boutique coche « J''ai »');
select lives_ok($$ select set_item_availability('00000000-0000-0000-0000-00000000c001', (select product_id from order_items where order_id = '00000000-0000-0000-0000-00000000c001'), false) $$, 'puis « Je n''ai pas »');

reset role;
select is((select available from order_items where order_id = '00000000-0000-0000-0000-00000000c001'), false, 'l''article est marqué indisponible');
select is((select count(*)::int from notifications where user_id = '00000000-0000-0000-0000-00000000c0c1' and kind = 'article_indisponible'), 1, 'la cliente est prévenue une fois');

select * from finish();
rollback;
