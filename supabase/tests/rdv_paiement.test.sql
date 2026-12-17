begin;
select plan(9);
update settings set cashout_fee_mode = 'pourcent', cashout_fee_percent = 1.5, cashout_fee_min_fcfa = 50, price_bilan_fcfa = 5000;
insert into boutiques (id, name, city) values ('00000000-0000-0000-0000-0000000008b1', 'B8', 'Yaoundé');
insert into auth.users (id, phone) values ('00000000-0000-0000-0000-0000000008c1', '237694100001'), ('00000000-0000-0000-0000-0000000008d1', '237694100003');
update profiles set role = 'dieteticien', boutique_id = '00000000-0000-0000-0000-0000000008b1' where id = '00000000-0000-0000-0000-0000000008d1';
create temp table t8 as select (((now() at time zone 'Africa/Douala')::date + 2)::timestamp + time '09:00') at time zone 'Africa/Douala' as s9;
grant select on t8 to authenticated;
insert into availability (dieteticien_id, starts_at, ends_at) select '00000000-0000-0000-0000-0000000008d1', s9, s9 + interval '1 hour' from t8;

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000008c1","role":"authenticated"}';
create temp table r8 as select book_appointment('00000000-0000-0000-0000-0000000008b1', (select s9 from t8), 'bilan', 'boutique', null, 'mobile_money', null, null) as id;
select is((select payment_status from appointments where id = (select id from r8)), 'attente', 'réservé, en attente de paiement');
select is((select price_fcfa + cashout_fee_fcfa from appointments where id = (select id from r8)), 5100, 'consultation 5 000 + frais de retrait 100');
reset role;
select is((select count(*)::int from notifications where user_id = '00000000-0000-0000-0000-0000000008d1'), 0, 'le diététicien n''est pas dérangé tant que ce n''est pas payé');
set local role authenticated;
select lives_ok($$ select pay_appointment((select id from r8), 'mtn', '9876543210') $$, 'la cliente envoie son code');
reset role;
select is((select count(*)::int from notifications where user_id = '00000000-0000-0000-0000-0000000008d1' and kind = 'rdv_confirme'), 1, 'le diététicien est prévenu');
-- le rendez-vous a eu lieu, payé, la cliente n'est pas venue
update appointments set payment_status = 'payee', starts_at = now() - interval '1 day' where id = (select id from r8);
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000008d1","role":"authenticated"}';
select lives_ok($$ select mark_appointment_absent((select id from r8)) $$, 'le diététicien marque la cliente absente');
select is((select refund_fcfa || ':' || refund_status from appointments where id = (select id from r8)), '2500:a_rembourser', 'la moitié est à rembourser');
select lives_ok($$ select mark_appointment_refunded((select id from r8)) $$, 'remboursement fait');
reset role;
-- un créneau jamais payé est libéré
insert into appointments (client_id, dieteticien_id, boutique_id, type, mode, starts_at, price_fcfa, payment_choice, payment_status, created_at)
values ('00000000-0000-0000-0000-0000000008c1', '00000000-0000-0000-0000-0000000008d1', '00000000-0000-0000-0000-0000000008b1', 'suivi', 'boutique',
        (select s9 from t8) + interval '30 minutes', 3000, 'mobile_money', 'attente', now() - interval '3 hours');
select public.expire_unpaid_appointments();
select is((select status from appointments where payment_status = 'attente'), 'annule', 'non payé après 2 h : créneau libéré');
select * from finish();
rollback;
