begin;
select plan(5);
update settings set consult_days = '{1,2,3,4,5,6,7}', consult_start = '09:00', consult_end = '12:00', slot_minutes = 30, show_example_testimonials = false;
create temp table j as select (now() at time zone 'Africa/Douala')::date + 10 as d;
grant select on j to authenticated;
delete from availability where (starts_at at time zone 'Africa/Douala')::date = (select d from j);
select ok((select count(*) from get_free_slots('00000000-0000-0000-0000-0000000000b1', (select d from j))) > 0, 'jour ordinaire : des créneaux');
insert into closed_days (day, reason) values ((select d from j), 'Congé');
select is((select count(*)::int from get_free_slots('00000000-0000-0000-0000-0000000000b1', (select d from j))), 0, 'jour fermé : aucun créneau');

-- un client ne ferme pas de jour
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a6","role":"authenticated"}', true);
select throws_ok($$ insert into closed_days (day) values (current_date + 40) $$, '42501', null, 'un client ne ferme pas de jour');

-- le gérant ajoute un témoignage reçu d'une cliente, publié tout de suite
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a5","role":"authenticated"}', true);
select lives_ok($$ insert into testimonials (client_id, product_id, display_name, city, duration, body, before_path, after_path, consent, status, reviewed_by, added_by_staff)
  select '00000000-0000-0000-0000-0000000000a5', p.id, 'Aïcha M.', 'Yaoundé', '1 mois', 'Très contente du suivi, merci.', '00000000-0000-0000-0000-0000000000a5/x-avant.jpg', '00000000-0000-0000-0000-0000000000a5/x-apres.jpg', true, 'valide', '00000000-0000-0000-0000-0000000000a5', true
  from products p where testimonials_allowed(p.id) limit 1 $$, 'le gérant ajoute un témoignage reçu');
-- le gérant ajoute une plage pour lui-même
select lives_ok($$ insert into availability (dieteticien_id, starts_at, ends_at) values ('00000000-0000-0000-0000-0000000000a5', now() + interval '20 days', now() + interval '20 days 2 hours') $$, 'le gérant saisit une plage');
select * from finish();
rollback;
