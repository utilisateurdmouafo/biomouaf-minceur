begin;
select plan(16);

insert into boutiques (id, name, city) values ('00000000-0000-0000-0000-00000000a0b1', 'BN', 'Yaoundé');
insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-00000000a0c1', '237692000001'),  -- client
  ('00000000-0000-0000-0000-00000000a0c2', '237692000002'),  -- autre client
  ('00000000-0000-0000-0000-00000000a0a1', '237692000003'),  -- boutique BN
  ('00000000-0000-0000-0000-00000000a0d1', '237692000004'),  -- diététicien
  ('00000000-0000-0000-0000-00000000a0e1', '237692000005'),  -- livreur
  ('00000000-0000-0000-0000-00000000a0a9', '237692000009');  -- gérant
update profiles set role = 'boutique', boutique_id = '00000000-0000-0000-0000-00000000a0b1' where id = '00000000-0000-0000-0000-00000000a0a1';
update profiles set role = 'dieteticien', boutique_id = '00000000-0000-0000-0000-00000000a0b1' where id = '00000000-0000-0000-0000-00000000a0d1';
update profiles set role = 'livreur' where id = '00000000-0000-0000-0000-00000000a0e1';
update profiles set role = 'gerant' where id = '00000000-0000-0000-0000-00000000a0a9';

insert into pickup_points (id, city, name, boutique_id) values ('00000000-0000-0000-0000-00000000a0f1', 'Yaoundé', 'PN', '00000000-0000-0000-0000-00000000a0b1');
insert into orders (id, client_id, boutique_id, mode, pickup_point_id, total_fcfa)
values ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000a0c1', '00000000-0000-0000-0000-00000000a0b1', 'retrait', '00000000-0000-0000-0000-00000000a0f1', 5000);

select is((select count(*)::int from notifications where user_id = '00000000-0000-0000-0000-00000000a0a1' and kind = 'commande_nouvelle'), 1,
  'une nouvelle commande notifie la boutique');
select is((select count(*)::int from notifications where user_id = '00000000-0000-0000-0000-00000000a0c1'), 0,
  'le client n''est pas notifié de sa propre commande');
select is((select count(*)::int from notifications where user_id = '00000000-0000-0000-0000-00000000a0a9' and kind = 'commande_nouvelle'), 1,
  'une nouvelle commande notifie aussi le gérant');

update orders set status = 'payee' where id = '00000000-0000-0000-0000-00000000a001';
select is((select payload->>'status' from notifications where user_id = '00000000-0000-0000-0000-00000000a0c1' and kind = 'commande_statut'), 'payee',
  'un changement de statut notifie le client');

insert into deliveries (order_id, livreur_id) values ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000a0e1');
select is((select count(*)::int from notifications where user_id = '00000000-0000-0000-0000-00000000a0e1' and kind = 'livraison_attribuee'), 1,
  'une attribution notifie le livreur');

insert into appointments (id, client_id, dieteticien_id, boutique_id, type, mode, starts_at, payment_choice, payment_status)
values ('00000000-0000-0000-0000-00000000a002', '00000000-0000-0000-0000-00000000a0c1', '00000000-0000-0000-0000-00000000a0d1', '00000000-0000-0000-0000-00000000a0b1',
        'bilan', 'boutique', (((now() at time zone 'Africa/Douala')::date + 1) + time '10:00') at time zone 'Africa/Douala', 'sur_place', 'sur_place');
select is((select count(*)::int from notifications where kind = 'rdv_confirme' and payload->>'appointment_id' = '00000000-0000-0000-0000-00000000a002'), 2, 'un rendez-vous notifie le client et le diététicien');

select ok(queue_appointment_reminders() >= 2, 'la tâche du soir envoie des rappels');
select is((select count(*)::int from notifications where kind = 'rdv_rappel' and payload->>'appointment_id' = '00000000-0000-0000-0000-00000000a002'), 2, 'la veille, un rappel part au client et au diététicien');
select is(queue_appointment_reminders(), 0, 'relancée, la tâche n''envoie plus rien');

insert into quote_requests (id, client_id, kind, details) values ('00000000-0000-0000-0000-00000000a003', '00000000-0000-0000-0000-00000000a0c1', 'gros', 'Cinquante boîtes');
insert into quotes (request_id, amount_fcfa, boutique_id) values ('00000000-0000-0000-0000-00000000a003', 100000, '00000000-0000-0000-0000-00000000a0b1');
select is((select count(*)::int from notifications where user_id = '00000000-0000-0000-0000-00000000a0c1' and kind = 'devis_recu'), 1, 'un devis envoyé notifie le client');

insert into messages (client_id, dieteticien_id, sender_id, body)
values ('00000000-0000-0000-0000-00000000a0c1', '00000000-0000-0000-0000-00000000a0d1', '00000000-0000-0000-0000-00000000a0d1', 'Bonjour');
select is((select count(*)::int from notifications where user_id = '00000000-0000-0000-0000-00000000a0c1' and kind = 'message'), 1, 'un message du diététicien notifie le client');

-- Lecture : chacun ne voit que les siennes
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000a0c2","role":"authenticated"}';
select is((select count(*)::int from notifications), 0, 'un autre client ne voit pas ces notifications');
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000a0c1","role":"authenticated"}';
select is(unread_notifications_count(), 5, 'le client a 5 notifications non lues (paiement, rdv, rappel, devis, message)');
select lives_ok($$ select mark_notifications_read() $$, 'il les marque comme lues');
select is(unread_notifications_count(), 0, 'plus rien de non lu');

-- Livraison faite : la boutique et le gérant sont prévenus
reset role;
update orders set status = 'livree' where id = '00000000-0000-0000-0000-00000000a001';
select is((select count(*)::int from notifications where kind = 'commande_livree' and user_id in ('00000000-0000-0000-0000-00000000a0a1', '00000000-0000-0000-0000-00000000a0a9')), 2,
  'une commande livrée prévient la boutique et le gérant');

select * from finish();
rollback;
