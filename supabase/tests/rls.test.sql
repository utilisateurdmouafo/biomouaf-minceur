begin;
select plan(9);

-- Fixtures (run as superuser, RLS bypassed)
insert into boutiques (id, name, city, address, phone) values
  ('00000000-0000-0000-0000-0000000000b1', 'Boutique Yaoundé', 'Yaoundé', 'Odza', '+237674132043'),
  ('00000000-0000-0000-0000-0000000000b2', 'Boutique Douala', 'Douala', 'À préciser', '+237600000000');

insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-0000000000c1', '237690000001'),
  ('00000000-0000-0000-0000-0000000000c2', '237690000002'),
  ('00000000-0000-0000-0000-0000000000a1', '237690000003');

update profiles set role = 'boutique', boutique_id = '00000000-0000-0000-0000-0000000000b1'
 where id = '00000000-0000-0000-0000-0000000000a1';

insert into products (id, slug, name_fr, name_en, price_fcfa, active) values
  ('00000000-0000-0000-0000-0000000000f1', 'the-biomouaf', 'Thé Biomouaf', 'Biomouaf tea', 12500, true),
  ('00000000-0000-0000-0000-0000000000f2', 'ancien', 'Ancien produit', 'Old product', 5000, false);

insert into stock (product_id, boutique_id, qty) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b1', 10),
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000b2', 7);

select is((select phone from profiles where id = '00000000-0000-0000-0000-0000000000c1'), '+237690000001',
  'un profil client est créé à l''inscription, téléphone au format +237');

-- Client c1
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';

select is((select count(*)::int from profiles), 1, 'un client ne lit que son propre profil');
select is((select id from profiles), '00000000-0000-0000-0000-0000000000c1'::uuid, '… et c''est bien le sien');
select is(auth_role(), 'client', 'auth_role() renvoie client');
select is((select count(*)::int from stock), 0, 'un client ne lit pas le stock');
select throws_ok($$ update profiles set role = 'gerant' where id = '00000000-0000-0000-0000-0000000000c1' $$,
  'P0001', 'seul le gérant peut changer un rôle', 'un client ne peut pas se donner un rôle');

-- Boutique a1 (Yaoundé)
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select results_eq($$ select boutique_id from stock $$,
  $$ values ('00000000-0000-0000-0000-0000000000b1'::uuid) $$,
  'une boutique ne lit pas le stock d''une autre boutique');

-- Visiteur anonyme
reset role;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select results_eq($$ select slug from products $$, $$ values ('the-biomouaf'::text) $$,
  'les produits actifs sont lisibles par tous, pas les inactifs');
select is((select count(*)::int from boutiques), 2, 'les boutiques sont publiques');

select * from finish();
rollback;
