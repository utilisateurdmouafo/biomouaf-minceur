begin;
select plan(13);

insert into boutiques (id, name, city) values ('00000000-0000-0000-0000-0000000092b1', 'B tem', 'Yaoundé');
insert into pickup_points (id, city, name, boutique_id) values ('00000000-0000-0000-0000-0000000092a1', 'Yaoundé', 'R tem', '00000000-0000-0000-0000-0000000092b1');
insert into products (id, slug, name_fr, name_en, price_fcfa, category_id) values
  ('00000000-0000-0000-0000-0000000092f1', 'tem-the', 'Thé minceur test', 'Slim tea test', 1000, null),
  ('00000000-0000-0000-0000-0000000092f2', 'tem-perruque', 'Perruque test', 'Wig test', 1000, (select id from categories where slug = 'beauty-hair')),
  ('00000000-0000-0000-0000-0000000092f3', 'tem-gelules', 'Gélules test', 'Capsules test', 1000, (select id from categories where slug = 'minceur'));
insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-0000000092c1', '237698009201'),  -- a acheté le thé
  ('00000000-0000-0000-0000-0000000092c2', '237698009202'),  -- n'a rien acheté
  ('00000000-0000-0000-0000-0000000092c3', '237698009203');  -- gérant
update profiles set role = 'gerant' where id = '00000000-0000-0000-0000-0000000092c3';
insert into orders (id, client_id, boutique_id, mode, pickup_point_id, total_fcfa, status) values
  ('00000000-0000-0000-0000-0000000092d1', '00000000-0000-0000-0000-0000000092c1', '00000000-0000-0000-0000-0000000092b1', 'retrait', '00000000-0000-0000-0000-0000000092a1', 0, 'livree');
insert into order_items (order_id, product_id, name, unit_price_fcfa, qty) values
  ('00000000-0000-0000-0000-0000000092d1', '00000000-0000-0000-0000-0000000092f1', 'Thé', 1000, 1),
  ('00000000-0000-0000-0000-0000000092d1', '00000000-0000-0000-0000-0000000092f2', 'Perruque', 1000, 1);

select ok(testimonials_allowed('00000000-0000-0000-0000-0000000092f1'), 'un thé accepte les témoignages');
select ok(testimonials_allowed('00000000-0000-0000-0000-0000000092f3'), 'un produit de l''espace Minceur aussi');
select ok(not testimonials_allowed('00000000-0000-0000-0000-0000000092f2'), 'une perruque non');

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000092c1","role":"authenticated"}';
select lives_ok($$ insert into testimonials (product_id, client_id, display_name, city, duration, body, before_path, after_path, consent)
  values ('00000000-0000-0000-0000-0000000092f1', auth.uid(), 'Aïcha M.', 'Douala', '3 semaines', 'Je me sens plus légère au quotidien.',
  auth.uid() || '/a.jpg', auth.uid() || '/b.jpg', true) $$, 'la cliente qui a acheté le thé envoie son témoignage');
select throws_ok($$ insert into testimonials (product_id, client_id, display_name, duration, body, before_path, after_path, consent)
  values ('00000000-0000-0000-0000-0000000092f1', auth.uid(), 'A', '1 mois', 'Texte assez long ici.', auth.uid() || '/a.jpg', auth.uid() || '/b.jpg', false) $$,
  '23514', null, 'sans la case de consentement : refusé');
select throws_ok($$ insert into testimonials (product_id, client_id, display_name, duration, body, before_path, after_path, consent, status)
  values ('00000000-0000-0000-0000-0000000092f1', auth.uid(), 'A', '1 mois', 'Texte assez long ici.', auth.uid() || '/a.jpg', auth.uid() || '/b.jpg', true, 'valide') $$,
  '42501', null, 'une cliente ne peut pas se valider elle-même');
select throws_ok($$ insert into testimonials (product_id, client_id, display_name, duration, body, before_path, after_path, consent)
  values ('00000000-0000-0000-0000-0000000092f2', auth.uid(), 'A', '1 mois', 'Texte assez long ici.', auth.uid() || '/a.jpg', auth.uid() || '/b.jpg', true) $$,
  '42501', null, 'pas de témoignage sur une perruque');
select is((select count(*)::int from testimonials where status = 'en_attente'), 1, 'elle voit son témoignage en attente');

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000092c2","role":"authenticated"}';
select throws_ok($$ insert into testimonials (product_id, client_id, display_name, duration, body, before_path, after_path, consent)
  values ('00000000-0000-0000-0000-0000000092f1', auth.uid(), 'B', '1 mois', 'Texte assez long ici.', auth.uid() || '/a.jpg', auth.uid() || '/b.jpg', true) $$,
  '42501', null, 'sans achat : refusé');
select is((select count(*)::int from testimonials), 0, 'les témoignages en attente des autres restent cachés');

reset role;
set local role anon;
select is((select count(*)::int from testimonial_counts()), 0, 'rien de publié avant validation');
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000092c3","role":"authenticated"}';
update testimonials set status = 'valide', reviewed_by = auth.uid(), reviewed_at = now() where product_id = '00000000-0000-0000-0000-0000000092f1';
reset role;
set local role anon;
select is((select n from testimonial_counts() where product_id = '00000000-0000-0000-0000-0000000092f1'), 1::bigint, 'validé par le gérant : visible et compté');
select is((select display_name from testimonials), 'Aïcha M.', 'tout le monde lit le témoignage validé');

select * from finish();
rollback;
