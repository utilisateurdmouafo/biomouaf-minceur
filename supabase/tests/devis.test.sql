begin;
select plan(10);

insert into boutiques (id, name, city) values ('00000000-0000-0000-0000-0000000009b1', 'B9', 'Yaoundé');
insert into auth.users (id, phone) values
  ('00000000-0000-0000-0000-0000000009c1', '237691000001'),
  ('00000000-0000-0000-0000-0000000009d1', '237691000002'),
  ('00000000-0000-0000-0000-0000000009d2', '237691000003'),
  ('00000000-0000-0000-0000-0000000009a1', '237691000004');
update profiles set role = 'dieteticien', boutique_id = '00000000-0000-0000-0000-0000000009b1' where id = '00000000-0000-0000-0000-0000000009d1';
update profiles set role = 'dieteticienne_principale' where id = '00000000-0000-0000-0000-0000000009d2';
update profiles set role = 'gerant' where id = '00000000-0000-0000-0000-0000000009a1';

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000009c1","role":"authenticated"}';
select lives_ok($$ insert into quote_requests (client_id, kind, details) values (auth.uid(), 'gros', '50 boîtes de thé pour revendre à Bafoussam') $$, 'demande de devis en gros');
select lives_ok($$ insert into quote_requests (client_id, kind, details) values (auth.uid(), 'programme', 'Programme 3 mois') $$, 'demande de programme');

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000009d1","role":"authenticated"}';
select is((select count(*)::int from quote_requests), 0, 'un diététicien simple ne lit aucune demande (ni gros, ni programme)');

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000009d2","role":"authenticated"}';
select results_eq($$ select kind from quote_requests where client_id = '00000000-0000-0000-0000-0000000009c1' $$, $$ values ('programme'::text) $$,
  'la diététicienne principale ne voit que les programmes');
select throws_ok($$ select send_quote((select id from quote_requests where kind = 'gros' limit 1), 100000, 'x', '00000000-0000-0000-0000-0000000009b1') $$,
  'P0001', 'demande introuvable', 'elle ne peut pas répondre à une demande en gros');

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000009a1","role":"authenticated"}';
select lives_ok($$ select send_quote((select id from quote_requests where kind = 'gros' and client_id = '00000000-0000-0000-0000-0000000009c1'),
  450000, '50 boîtes à 9 000 FCFA', '00000000-0000-0000-0000-0000000009b1') $$, 'le gérant envoie le devis en gros');

set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-0000000009c1","role":"authenticated"}';
select lives_ok($$ select accept_quote((select q.id from quotes q join quote_requests r on r.id = q.request_id where r.kind = 'gros' and r.client_id = auth.uid()), 'orange', 'DEVIS-9-1') $$,
  'le client accepte et donne son code de paiement');
select is((select count(*)::int from orders where client_id = auth.uid()), 1, 'accepter un devis crée exactement une commande');
select is((select total_fcfa || ':' || status from orders where client_id = auth.uid()), '450000:paiement_a_verifier', 'au montant du devis, paiement à vérifier');
select throws_ok($$ select accept_quote((select q.id from quotes q join quote_requests r on r.id = q.request_id where r.kind = 'gros' and r.client_id = auth.uid()), 'orange', 'DEVIS-9-2') $$,
  'P0001', 'devis déjà traité', 'un devis ne s''accepte qu''une fois');

select * from finish();
rollback;
