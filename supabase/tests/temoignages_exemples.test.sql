begin;
select plan(6);
insert into products (id, slug, name_fr, name_en, price_fcfa) values ('00000000-0000-0000-0000-0000000093f1', 'ex-the', 'Thé exemple', 'Example tea', 1000);
insert into auth.users (id, phone) values ('00000000-0000-0000-0000-0000000093c1', '237698009301'), ('00000000-0000-0000-0000-0000000093c2', '237698009302');
update profiles set role = 'gerant' where id = '00000000-0000-0000-0000-0000000093c1';
update settings set show_example_testimonials = true;

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000093c2","role":"authenticated"}';
select throws_ok($$ insert into testimonials (product_id, client_id, is_example, display_name, duration, body, before_path, after_path, consent)
  values ('00000000-0000-0000-0000-0000000093f1', auth.uid(), true, 'X', '1 mois', 'Texte d''exemple assez long.', '/demo/a.svg', '/demo/b.svg', true) $$,
  '42501', null, 'une cliente ne crée pas d''exemple');
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000093c1","role":"authenticated"}';
select lives_ok($$ insert into testimonials (product_id, client_id, is_example, display_name, duration, body, before_path, after_path, consent)
  values ('00000000-0000-0000-0000-0000000093f1', auth.uid(), true, 'Cliente exemple 1', '1 mois', 'Texte d''exemple assez long.', '/demo/a.svg', '/demo/b.svg', true) $$,
  'le gérant crée un exemple');
select throws_ok($$ update testimonials set status = 'valide' where is_example $$, '23514', null, 'un exemple ne peut jamais être validé');
reset role;
set local request.jwt.claims to '{"role":"anon"}';

set local role anon;
select is((select count(*)::int from testimonials where is_example), 1, 'interrupteur activé : tout le monde voit l''exemple');
select is((select count(*)::int from testimonial_counts()), 0, 'un exemple ne compte jamais comme témoignage');
reset role;
update settings set show_example_testimonials = false;
set local role anon;
select is((select count(*)::int from testimonials where is_example), 0, 'interrupteur éteint : plus visible');
select * from finish();
rollback;
