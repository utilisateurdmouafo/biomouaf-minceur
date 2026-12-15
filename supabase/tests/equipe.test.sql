begin;
select plan(11);

-- gérant du seed : …a5
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a5","role":"authenticated"}', true);
set local role authenticated;

select lives_ok($$ select invite_staff('Nouvelle.Gerante@Example.com', 'gerant', null) $$, 'le gérant invite une adresse');
select is((select role from staff_invites where email = 'nouvelle.gerante@example.com'), 'gerant', 'l''adresse est rangée en minuscules');
select throws_ok($$ select invite_staff('x@example.com', 'boutique', null) $$, 'une boutique doit être choisie', 'un compte boutique exige sa boutique');

reset role;
-- la personne invitée se connecte avec Google
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role)
values ('00000000-0000-0000-0000-0000000000c1', 'nouvelle.gerante@example.com', now(), '{"name":"Nouvelle"}', 'authenticated', 'authenticated');
select is((select role from profiles where id = '00000000-0000-0000-0000-0000000000c1'), 'gerant', 'à sa première connexion elle reçoit le rôle invité');
select is((select email from profiles where id = '00000000-0000-0000-0000-0000000000c1'), 'nouvelle.gerante@example.com', 'son adresse est sur son profil');

-- un client déjà inscrit est invité : son rôle change tout de suite
insert into auth.users (id, email, email_confirmed_at, aud, role) values ('00000000-0000-0000-0000-0000000000c2', 'deja@example.com', now(), 'authenticated', 'authenticated');
set local role authenticated;
select lives_ok($$ select invite_staff('deja@example.com', 'boutique', '00000000-0000-0000-0000-0000000000b1') $$, 'inviter un compte existant');
select is((select role from profiles where id = '00000000-0000-0000-0000-0000000000c2'), 'boutique', 'un compte existant change de rôle tout de suite');

select lives_ok($$ select set_staff_role('00000000-0000-0000-0000-0000000000c2', 'client', null) $$, 'le gérant repasse un membre en client');

-- on ne peut pas retirer le dernier gérant
select lives_ok($$ select set_staff_role('00000000-0000-0000-0000-0000000000c1', 'client', null) $$, 'retirer un gérant quand il en reste un autre');
select throws_ok($$ select set_staff_role('00000000-0000-0000-0000-0000000000a5', 'client', null) $$, 'il faut garder au moins un gérant', 'le dernier gérant reste gérant');

-- un non-gérant ne peut rien faire
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select throws_ok($$ select invite_staff('y@example.com', 'gerant', null) $$, 'réservé au gérant', 'une boutique ne peut pas inviter');

select * from finish();
rollback;
