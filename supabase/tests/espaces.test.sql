begin;
select plan(7);

select is((select array_agg(slug order by position) from categories),
  array['minceur','sante','beauty','fitness','beauty-hair'], 'les 5 espaces existent dans l''ordre');
select has_column('products', 'category_id', 'un produit appartient à un espace');

insert into categories (id, slug, name_fr, name_en, position, active) values
  ('00000000-0000-0000-0000-00000000ca01', 'cache-test', 'Caché', 'Hidden', 99, false);
insert into auth.users (id, phone) values ('00000000-0000-0000-0000-00000000ca0a', '237694000001'), ('00000000-0000-0000-0000-00000000ca0b', '237694000002');
update profiles set role = 'gerant' where id = '00000000-0000-0000-0000-00000000ca0a';

set local role anon;
select is((select count(*)::int from categories where slug = 'cache-test'), 0, 'un espace masqué disparaît du site public');
select is((select count(*)::int from categories where slug = 'minceur'), 1, 'le public voit les espaces actifs');

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000ca0b","role":"authenticated"}';
update categories set name_fr = 'Pirate' where slug = 'minceur';
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000ca0a","role":"authenticated"}';
select isnt((select name_fr from categories where slug = 'minceur'), 'Pirate', 'un client ne renomme pas un espace');
select lives_ok($$ update categories set name_fr = 'Espace Minceur' where slug = 'minceur' $$, 'le gérant renomme un espace');
select is((select count(*)::int from categories where slug = 'cache-test'), 1, 'le gérant voit les espaces masqués');

select * from finish();
rollback;
