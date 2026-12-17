begin;
select plan(5);

insert into auth.users (id, email, raw_user_meta_data, aud, role)
values ('00000000-0000-0000-0000-0000000000a1', 'cliente@example.com',
        '{"full_name":"Awa Ngono","avatar_url":"x"}', 'authenticated', 'authenticated');
select is((select full_name from profiles where id = '00000000-0000-0000-0000-0000000000a1'), 'Awa Ngono',
  'un compte Google reprend le nom donné par Google');
select is((select phone from profiles where id = '00000000-0000-0000-0000-0000000000a1'), null,
  'un compte Google n''a pas encore de téléphone');
select is((select role from profiles where id = '00000000-0000-0000-0000-0000000000a1'), 'client',
  'un compte Google est un client');

-- 17/12 : numéro déjà enregistré dans le profil d'un compte Google, puis connexion par ce numéro
update profiles set phone = '+237680611118' where id = '00000000-0000-0000-0000-0000000000a1';
select lives_ok($$insert into auth.users (id, phone, aud, role)
  values ('00000000-0000-0000-0000-0000000000a2', '237680611118', 'authenticated', 'authenticated')$$,
  'la connexion par un numéro déjà dans un autre profil ne plante pas');
select is((select phone from profiles where id = '00000000-0000-0000-0000-0000000000a2'), null,
  'le nouveau profil est créé sans prendre le numéro de l''autre');

select * from finish();
rollback;
