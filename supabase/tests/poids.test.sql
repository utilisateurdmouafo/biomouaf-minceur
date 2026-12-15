begin;
select plan(11);

insert into boutiques (id, name, city) values ('00000000-0000-0000-0000-0000000008b1', 'B8', 'Yaoundé'), ('00000000-0000-0000-0000-0000000008b2', 'B8bis', 'Douala');
insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-0000000008c1', '237692000001'),
  ('00000000-0000-0000-0000-0000000008c2', '237692000002'),
  ('00000000-0000-0000-0000-0000000008d1', '237692000003'),
  ('00000000-0000-0000-0000-0000000008d2', '237692000004'),
  ('00000000-0000-0000-0000-0000000008d3', '237692000005');
update profiles set role = 'dieteticien', boutique_id = '00000000-0000-0000-0000-0000000008b1' where id = '00000000-0000-0000-0000-0000000008d1';
update profiles set role = 'dieteticien', boutique_id = '00000000-0000-0000-0000-0000000008b2' where id = '00000000-0000-0000-0000-0000000008d2';
update profiles set role = 'dieteticienne_principale' where id = '00000000-0000-0000-0000-0000000008d3';
-- c1 est suivi à la boutique B8
insert into appointments (client_id, dieteticien_id, boutique_id, type, mode, starts_at, payment_choice, payment_status)
values ('00000000-0000-0000-0000-0000000008c1', '00000000-0000-0000-0000-0000000008d1', '00000000-0000-0000-0000-0000000008b1', 'bilan', 'boutique', now() - interval '3 days', 'sur_place', 'sur_place');

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000008c1","role":"authenticated"}';
select lives_ok($$ select add_weight(auth.uid(), 82.5, current_date - 1) $$, 'le client ajoute sa pesée');
select throws_ok($$ select add_weight(auth.uid(), 15, current_date) $$, '23514', null, 'poids < 20 kg refusé');
select throws_ok($$ select add_weight(auth.uid(), 301, current_date) $$, '23514', null, 'poids > 300 kg refusé');
select throws_ok($$ select add_weight('00000000-0000-0000-0000-0000000008c2', 70, current_date) $$, 'P0001', 'client introuvable', 'un client n''écrit pas la courbe d''un autre');

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000008c2","role":"authenticated"}';
select is((select count(*)::int from weight_entries where client_id = '00000000-0000-0000-0000-0000000008c1'), 0, 'un client ne lit pas la courbe d''un autre');

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000008d1","role":"authenticated"}';
select is((select count(*)::int from weight_entries where client_id = '00000000-0000-0000-0000-0000000008c1'), 1, 'le diététicien de la boutique lit la courbe de son client');
select lives_ok($$ select add_weight('00000000-0000-0000-0000-0000000008c1', 81.9, current_date) $$, 'il saisit le poids au rendez-vous');
select is((select source from weight_entries where kg = 81.9), 'dieteticien', 'source = diététicien');
select lives_ok($$ insert into assessments (client_id, dieteticien_id, notes) values ('00000000-0000-0000-0000-0000000008c1', auth.uid(), 'Bilan initial') $$, 'il écrit un bilan');

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000008d2","role":"authenticated"}';
select is((select count(*)::int from weight_entries where client_id = '00000000-0000-0000-0000-0000000008c1'), 0, 'le diététicien d''une autre boutique ne la lit pas');

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000008d3","role":"authenticated"}';
select is((select count(*)::int from weight_entries where client_id = '00000000-0000-0000-0000-0000000008c1'), 2, 'la diététicienne principale lit tout');

select * from finish();
rollback;
