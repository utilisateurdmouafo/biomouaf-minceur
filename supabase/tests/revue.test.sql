begin;
select plan(14);

insert into boutiques (id, name, city) values ('00000000-0000-0000-0000-0000000fb001', 'BR', 'Yaoundé'), ('00000000-0000-0000-0000-0000000fb002', 'BR2', 'Douala');
insert into auth.users (id, phone, email) values
  ('00000000-0000-0000-0000-0000000fc001', '237694000001', null),                -- client pirate
  ('00000000-0000-0000-0000-0000000fa001', '237694000002', null),                -- gérant
  ('00000000-0000-0000-0000-0000000fd001', '237694000003', null),                -- diététicienne principale
  ('00000000-0000-0000-0000-0000000fe001', '237694000004', null),                -- livreur de BR2
  ('00000000-0000-0000-0000-0000000fa002', '237694000005', null);                -- boutique BR
update profiles set role = 'gerant' where id = '00000000-0000-0000-0000-0000000fa001';
update profiles set role = 'dieteticienne_principale' where id = '00000000-0000-0000-0000-0000000fd001';
update profiles set role = 'livreur', boutique_id = '00000000-0000-0000-0000-0000000fb002', available = true where id = '00000000-0000-0000-0000-0000000fe001';
update profiles set role = 'boutique', boutique_id = '00000000-0000-0000-0000-0000000fb001' where id = '00000000-0000-0000-0000-0000000fa002';

-- C1 : un client ne peut pas écrire l'adresse e-mail de son profil
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000fc001","role":"authenticated"}';
select throws_ok($$ update profiles set email = 'invitee@example.com' where id = auth.uid() $$, 'P0001', 'seul le gérant peut changer un rôle', 'un client ne change pas son adresse de profil');

-- I1 : une invitation ne s'applique qu'à une adresse confirmée
reset role;
insert into staff_invites (email, role) values ('invitee@example.com', 'gerant');
insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-0000-0000-0000000fc002', 'invitee@example.com', null);
select is((select role from profiles where id = '00000000-0000-0000-0000-0000000fc002'), 'client', 'adresse non confirmée : pas de rôle');
update auth.users set email_confirmed_at = now() where id = '00000000-0000-0000-0000-0000000fc002';
select is((select role from profiles where id = '00000000-0000-0000-0000-0000000fc002'), 'gerant', 'adresse confirmée ensuite : le rôle invité s''applique');
insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-0000-0000-0000000fc003', 'google@example.com', now());
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000fa001","role":"authenticated"}';
select invite_staff('google@example.com', 'dieteticienne_principale', null);
select is((select role from profiles where id = '00000000-0000-0000-0000-0000000fc003'), 'dieteticienne_principale', 'invitation d''un compte Google existant (adresse confirmée)');

-- I4 : un message du client notifie la diététicienne principale
reset role;
insert into messages (client_id, dieteticien_id, sender_id, body) values ('00000000-0000-0000-0000-0000000fc001', null, '00000000-0000-0000-0000-0000000fc001', 'Bonjour');
select ok(exists (select 1 from notifications where user_id = '00000000-0000-0000-0000-0000000fd001' and kind = 'message'), 'un message du client notifie la diététicienne principale');

-- M3 : un client ne peut pas viser un destinataire arbitraire
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000fc001","role":"authenticated"}';
select throws_ok($$ insert into messages (client_id, dieteticien_id, sender_id, body) values (auth.uid(), '00000000-0000-0000-0000-0000000fa001', auth.uid(), 'spam') $$,
  '42501', null, 'un client n''adresse pas un message à n''importe qui');

-- I6 : un même code de paiement ne sert pas pour une commande et un rendez-vous
reset role;
insert into pickup_points (id, city, name, boutique_id) values ('00000000-0000-0000-0000-0000000ff001', 'Yaoundé', 'PR', '00000000-0000-0000-0000-0000000fb001');
insert into orders (id, client_id, boutique_id, mode, pickup_point_id, total_fcfa, payment_code, contact_phone)
values ('00000000-0000-0000-0000-0000000f0001', '00000000-0000-0000-0000-0000000fc002', '00000000-0000-0000-0000-0000000fb001', 'retrait', '00000000-0000-0000-0000-0000000ff001', 5000, 'CODE-UNIQUE-1', '+237699112233');
select throws_ok($$ insert into appointments (client_id, dieteticien_id, boutique_id, type, mode, visio_channel, starts_at, payment_choice, payment_code, payment_status)
  values ('00000000-0000-0000-0000-0000000fc002', '00000000-0000-0000-0000-0000000fd001', '00000000-0000-0000-0000-0000000fb001', 'bilan', 'visio', 'whatsapp', now() + interval '3 days', 'mobile_money', 'CODE-UNIQUE-1', 'a_verifier') $$,
  '23505', null, 'un code déjà utilisé par une commande est refusé pour un rendez-vous');

-- I8 : le téléphone de la commande remplit le profil s'il est vide
select is((select phone from profiles where id = '00000000-0000-0000-0000-0000000fc002'), '+237699112233', 'le numéro donné à la commande devient celui du profil');

-- I5 : une commande issue d'un devis peut être préparée puis remise
insert into quote_requests (id, client_id, kind, details) values ('00000000-0000-0000-0000-0000000f0e01', '00000000-0000-0000-0000-0000000fc002', 'gros', 'Vingt boîtes');
insert into quotes (id, request_id, amount_fcfa, boutique_id) values ('00000000-0000-0000-0000-0000000f0e02', '00000000-0000-0000-0000-0000000f0e01', 90000, '00000000-0000-0000-0000-0000000fb001');
update orders set mode = 'devis', pickup_point_id = null, quote_id = '00000000-0000-0000-0000-0000000f0e02', status = 'payee' where id = '00000000-0000-0000-0000-0000000f0001';
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000fa002","role":"authenticated"}';
select lives_ok($$ select mark_ready_for_pickup('00000000-0000-0000-0000-0000000f0001') $$, 'une commande sur devis peut être mise « prête »');
select lives_ok($$ select mark_picked_up('00000000-0000-0000-0000-0000000f0001') $$, 'puis remise au client');

-- M5 : une boutique n'attribue pas le livreur d'une autre boutique
reset role;
insert into delivery_zones (id, city, name, fee_fcfa, boutique_id) values ('00000000-0000-0000-0000-0000000f0f01', 'Yaoundé', 'ZR', 1000, '00000000-0000-0000-0000-0000000fb001');
insert into orders (id, client_id, boutique_id, mode, zone_id, delivery_method, total_fcfa, status)
values ('00000000-0000-0000-0000-0000000f0002', '00000000-0000-0000-0000-0000000fc002', '00000000-0000-0000-0000-0000000fb001', 'livraison', '00000000-0000-0000-0000-0000000f0f01', 'livreur', 6000, 'payee');
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000fa002","role":"authenticated"}';
select throws_ok($$ select assign_livreur('00000000-0000-0000-0000-0000000f0002', '00000000-0000-0000-0000-0000000fe001') $$, 'P0001', 'livreur indisponible', 'livreur d''une autre boutique refusé');

-- I7 : au plus 3 rendez-vous à venir par client
reset role;
insert into appointments (client_id, dieteticien_id, boutique_id, type, mode, starts_at, payment_choice, payment_status)
select '00000000-0000-0000-0000-0000000fc001', '00000000-0000-0000-0000-0000000fd001', '00000000-0000-0000-0000-0000000fb001', 'suivi', 'boutique', now() + (n || ' days')::interval, 'sur_place', 'sur_place'
from generate_series(1, 3) n;
select throws_ok($$ insert into appointments (client_id, dieteticien_id, boutique_id, type, mode, starts_at, payment_choice, payment_status)
  values ('00000000-0000-0000-0000-0000000fc001', '00000000-0000-0000-0000-0000000fd001', '00000000-0000-0000-0000-0000000fb001', 'suivi', 'boutique', now() + interval '9 days', 'sur_place', 'sur_place') $$,
  'P0001', 'trop de rendez-vous à venir', 'un 4e rendez-vous à venir est refusé');

-- M2 : un bilan ne change pas de client
insert into assessments (id, client_id, dieteticien_id, notes) values ('00000000-0000-0000-0000-0000000f0a01', '00000000-0000-0000-0000-0000000fc001', '00000000-0000-0000-0000-0000000fd001', 'Bilan');
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000fd001","role":"authenticated"}';
select throws_ok($$ update assessments set client_id = '00000000-0000-0000-0000-0000000fc002' where id = '00000000-0000-0000-0000-0000000f0a01' $$,
  '42501', null, 'un bilan ne passe pas dans le dossier d''un autre client');

-- M1 : la date du jour à Douala est acceptée
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000fc001","role":"authenticated"}';
select lives_ok($$ select add_weight(auth.uid(), 80, (now() at time zone 'Africa/Douala')::date) $$, 'pesée datée du jour à Douala acceptée');

select * from finish();
rollback;
