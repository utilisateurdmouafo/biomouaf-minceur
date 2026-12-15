begin;
select plan(8);

insert into products (id, slug, name_fr, name_en, price_fcfa, active) values
  ('00000000-0000-0000-0000-00000000ad01', 'actif-test', 'Actif', 'Active', 1000, true),
  ('00000000-0000-0000-0000-00000000ad02', 'inactif-test', 'Inactif', 'Inactive', 1000, false);
insert into auth.users (id, phone) values ('00000000-0000-0000-0000-00000000ad0a', '237693000001'), ('00000000-0000-0000-0000-00000000ad0b', '237693000002');
update profiles set role = 'gerant' where id = '00000000-0000-0000-0000-00000000ad0a';

select is((select public from storage.buckets where id = 'produits'), true, 'le dossier photos produits est public en lecture');
set local role anon;
select is((select count(*)::int from products where slug in ('actif-test','inactif-test')), 1, 'un produit inactif disparaît du catalogue public');

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000ad0b","role":"authenticated"}';
select throws_ok($$ update profiles set role = 'gerant' where id = auth.uid() $$, 'P0001', 'seul le gérant peut changer un rôle', 'un client ne se donne pas un rôle');
update products set price_fcfa = 1 where id = '00000000-0000-0000-0000-00000000ad01';
update settings set price_bilan_fcfa = 1;

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000ad0a","role":"authenticated"}';
select is((select price_fcfa from products where id = '00000000-0000-0000-0000-00000000ad01'), 1000, 'un client ne change pas un prix');
select isnt((select price_bilan_fcfa from settings), 1, 'un client ne change pas le prix des consultations');
select is((select count(*)::int from products where slug in ('actif-test','inactif-test')), 2, 'le gérant voit aussi les produits inactifs');
select lives_ok($$ update products set price_fcfa = 2000, active = true where id = '00000000-0000-0000-0000-00000000ad02' $$, 'le gérant modifie et réactive un produit');

-- photos : bucket public, écriture réservée au gérant
select lives_ok($$ insert into storage.objects (bucket_id, name, owner) values ('produits', 'test/photo.webp', auth.uid()) $$, 'le gérant dépose une photo');

select * from finish();
rollback;
