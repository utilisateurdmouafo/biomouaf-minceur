begin;
select plan(13);

insert into boutiques (id, name, city) values ('00000000-0000-0000-0000-0000000007b1', 'B7', 'Yaoundé');
insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-0000000007c1', '237694000001'),
  ('00000000-0000-0000-0000-0000000007c2', '237694000002'),
  ('00000000-0000-0000-0000-0000000007d1', '237694000003'),
  ('00000000-0000-0000-0000-0000000007d2', '237694000004');
update profiles set role = 'dieteticien', boutique_id = '00000000-0000-0000-0000-0000000007b1' where id = '00000000-0000-0000-0000-0000000007d1';
update profiles set role = 'dieteticien' where id = '00000000-0000-0000-0000-0000000007d2';

-- demain 9 h → 11 h (heure de Douala)
create temp table t7 as select (((now() at time zone 'Africa/Douala')::date + 2)::timestamp + time '09:00') at time zone 'Africa/Douala' as s9,
                               (((now() at time zone 'Africa/Douala')::date + 2)::timestamp + time '09:30') at time zone 'Africa/Douala' as s930;
grant select on t7 to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000007d1","role":"authenticated"}';
select lives_ok($$ insert into availability (dieteticien_id, starts_at, ends_at)
  select auth.uid(), s9, s9 + interval '2 hours' from t7 $$, 'le diététicien saisit ses disponibilités');

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000007d2","role":"authenticated"}';
select throws_ok($$ insert into availability (dieteticien_id, starts_at, ends_at)
  select '00000000-0000-0000-0000-0000000007d1', s9, s9 + interval '1 hour' from t7 $$, '42501', null,
  'un diététicien ne saisit pas les disponibilités d''un autre');

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000007c1","role":"authenticated"}';
select is((select count(*)::int from get_free_slots('00000000-0000-0000-0000-0000000007b1', (now() at time zone 'Africa/Douala')::date + 2) where not taken), 4,
  '4 créneaux de 30 min libres');
select lives_ok($$ select book_appointment('00000000-0000-0000-0000-0000000007b1', (select s9 from t7), 'bilan', 'boutique', null, 'sur_place', null, null) $$,
  'le client 1 réserve 9 h');
select is((select taken from get_free_slots('00000000-0000-0000-0000-0000000007b1', (now() at time zone 'Africa/Douala')::date + 2) where starts_at = (select s9 from t7)), true,
  'le créneau de 9 h devient indisponible');

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000007c2","role":"authenticated"}';
select throws_ok($$ select book_appointment('00000000-0000-0000-0000-0000000007b1', (select s9 from t7), 'suivi', 'boutique', null, 'sur_place', null, null) $$,
  'P0001', 'créneau indisponible', 'le client 2 ne peut pas prendre le même créneau');
select throws_ok($$ select book_appointment('00000000-0000-0000-0000-0000000007b1', (select s9 from t7) + interval '5 hours', 'suivi', 'boutique', null, 'sur_place', null, null) $$,
  'P0001', 'créneau indisponible', 'hors des disponibilités : refusé');
select lives_ok($$ select book_appointment('00000000-0000-0000-0000-0000000007b1', (select s930 from t7), 'suivi', 'visio', 'whatsapp', 'mobile_money', null, null) $$,
  'sans code : le créneau est réservé, à payer ensuite');
select is((select string_agg(payment_status, ',') from appointments), 'attente', 'le client 2 ne voit que son rendez-vous, en attente de paiement');

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000007c1","role":"authenticated"}';
select lives_ok($$ select cancel_appointment((select id from appointments where client_id = auth.uid() limit 1)) $$, 'le client 1 annule (la veille au plus tard)');
select is((select taken from get_free_slots('00000000-0000-0000-0000-0000000007b1', (now() at time zone 'Africa/Douala')::date + 2) where starts_at = (select s9 from t7)), false,
  'après annulation, le créneau redevient libre');

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000007c2","role":"authenticated"}';
select lives_ok($$ select book_appointment('00000000-0000-0000-0000-0000000007b1', (select s9 from t7), 'suivi', 'visio', 'meet', 'mobile_money', 'orange', 'RDV-7-1') $$,
  'le client 2 peut alors le réserver, en visio avec un code');
select is((select payment_status from appointments where client_id = auth.uid() and starts_at = (select s9 from t7) and status = 'confirme'), 'a_verifier', 'paiement à vérifier par la boutique');

select * from finish();
rollback;
