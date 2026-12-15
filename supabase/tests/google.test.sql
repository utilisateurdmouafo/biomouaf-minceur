begin;
select plan(3);

insert into auth.users (id, email, raw_user_meta_data, aud, role)
values ('00000000-0000-0000-0000-0000000000a1', 'cliente@example.com',
        '{"full_name":"Awa Ngono","avatar_url":"x"}', 'authenticated', 'authenticated');
select is((select full_name from profiles where id = '00000000-0000-0000-0000-0000000000a1'), 'Awa Ngono',
  'un compte Google reprend le nom donné par Google');
select is((select phone from profiles where id = '00000000-0000-0000-0000-0000000000a1'), null,
  'un compte Google n''a pas encore de téléphone');
select is((select role from profiles where id = '00000000-0000-0000-0000-0000000000a1'), 'client',
  'un compte Google est un client');

select * from finish();
rollback;
