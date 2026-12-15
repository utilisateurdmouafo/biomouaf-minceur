begin;
select plan(10);

insert into boutiques (id, name, city) values ('00000000-0000-0000-0000-00000000f6b1', 'B6', 'Yaoundé');
insert into delivery_zones (id, city, name, fee_fcfa, boutique_id) values ('00000000-0000-0000-0000-00000000f6e1', 'Yaoundé', 'Zone 6', 0, '00000000-0000-0000-0000-00000000f6b1');
insert into products (id, slug, name_fr, name_en, price_fcfa) values ('00000000-0000-0000-0000-00000000f6f1', 'test-6', 'P6', 'P6', 1000);
insert into stock values ('00000000-0000-0000-0000-00000000f6f1', '00000000-0000-0000-0000-00000000f6b1', 10);
insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-00000000f6c1', '237695000001'),
  ('00000000-0000-0000-0000-00000000f6d1', '237695000002'),
  ('00000000-0000-0000-0000-00000000f6d2', '237695000003'),
  ('00000000-0000-0000-0000-00000000f6a1', '237695000004');
update profiles set role = 'livreur', available = true where id in ('00000000-0000-0000-0000-00000000f6d1', '00000000-0000-0000-0000-00000000f6d2');
update profiles set role = 'boutique', boutique_id = '00000000-0000-0000-0000-00000000f6b1' where id = '00000000-0000-0000-0000-00000000f6a1';

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000f6c1","role":"authenticated"}';
create temp table t6 as select place_order('[{"product_id":"00000000-0000-0000-0000-00000000f6f1","qty":1}]', 'livraison', null,
  '00000000-0000-0000-0000-00000000f6e1', 'Q', 'Adr 6', '+237695000001', 'orange', 'L6-1') as o;
grant select on t6 to authenticated;

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000f6a1","role":"authenticated"}';
select validate_payment((select o from t6));
select assign_livreur((select o from t6), '00000000-0000-0000-0000-00000000f6d1');

-- Livreur 1 (attribué)
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000f6d1","role":"authenticated"}';
select is((select count(*)::int from deliveries), 1, 'le livreur voit sa livraison');
select is((select address from orders where id = (select o from t6)), 'Adr 6', 'il lit l''adresse de la commande');
select throws_ok($$ select mark_delivered((select o from t6)) $$, 'P0001', 'la livraison doit être en route', '« livré » refusé tant que pas « en route »');
select lives_ok($$ select mark_en_route((select o from t6)) $$, 'en route');
select lives_ok($$ select mark_delivered((select o from t6)) $$, 'livré');
select is((select status from orders where id = (select o from t6)), 'livree', 'la commande passe à livrée');
select lives_ok($$ select set_available(false) $$, 'le livreur se rend indisponible');
select is((select available from profiles where id = auth.uid()), false, '… et il l''est');

-- Livreur 2 (pas attribué)
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000f6d2","role":"authenticated"}';
select is((select count(*)::int from orders where id = (select o from t6)), 0, 'un autre livreur ne lit pas cette commande');
select throws_ok($$ select mark_en_route((select o from t6)) $$, 'P0001', 'livraison introuvable', 'ni ne peut la modifier');

select * from finish();
rollback;
