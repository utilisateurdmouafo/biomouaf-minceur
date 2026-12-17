begin;
select plan(10);

select is(normalize_cm_phone('680 61 11 18'), '+237680611118', 'numéro à 9 chiffres');
select is(normalize_cm_phone('+237 680611118'), '+237680611118', 'numéro avec indicatif');
select is(normalize_cm_phone('12345'), null, 'numéro invalide');

-- le gérant ajoute un livreur par numéro (pas encore de compte)
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a5","role":"authenticated"}';
select lives_ok($$select invite_staff_phone('680611118', 'Paul Livreur', 'livreur', '00000000-0000-0000-0000-0000000000b1')$$,
  'le gérant ajoute un livreur par numéro');
select throws_ok($$select invite_staff_phone('680611119', '  ', 'livreur', null)$$, 'P0001', 'nom manquant', 'le nom est obligatoire');
reset role;

-- le livreur se connecte : compte créé puis code saisi
insert into auth.users (id, phone, aud, role) values ('00000000-0000-0000-0000-00000000c0c1', '237680611118', 'authenticated', 'authenticated');
select is((select role from profiles where id = '00000000-0000-0000-0000-00000000c0c1'), 'client', 'pas de rôle tant que le code n''est pas saisi');
update auth.users set phone_confirmed_at = now() where id = '00000000-0000-0000-0000-00000000c0c1';
select is((select role || ' · ' || full_name || ' · ' || boutique_id::text from profiles where id = '00000000-0000-0000-0000-00000000c0c1'),
  'livreur · Paul Livreur · 00000000-0000-0000-0000-0000000000b1', 'à la connexion : rôle, nom et boutique du gérant');

-- compte existant : le rôle s'applique tout de suite
insert into auth.users (id, phone, phone_confirmed_at, aud, role) values ('00000000-0000-0000-0000-00000000c0c2', '237677000111', now(), 'authenticated', 'authenticated');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a5","role":"authenticated"}';
select lives_ok($$select invite_staff_phone('677 00 01 11', 'Marie Vendeuse', 'boutique', '00000000-0000-0000-0000-0000000000b1')$$, 'ajout d''un compte existant');
reset role;
select is((select role || ' · ' || full_name from profiles where id = '00000000-0000-0000-0000-00000000c0c2'), 'boutique · Marie Vendeuse', 'compte existant : rôle et nom tout de suite');

-- une cliente ne peut pas s'inviter
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000c0c2","role":"authenticated"}';
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000e2e1","role":"authenticated"}';
select throws_ok($$select invite_staff_phone('690000099', 'X', 'gerant', null)$$, 'P0001', 'réservé au gérant', 'réservé au gérant');
reset role;

select * from finish();
rollback;
