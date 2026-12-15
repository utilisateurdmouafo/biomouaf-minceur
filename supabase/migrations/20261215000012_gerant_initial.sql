-- Compte gérant de départ, choisi par le propriétaire (15/12/2026).
-- Modifiable ensuite dans l'espace gérant, écran Équipe. Pour un autre site : changer cette adresse.
insert into public.staff_invites (email, role) values ('dmouafo@gmail.com', 'gerant')
on conflict (email) do update set role = 'gerant';
update public.profiles set role = 'gerant', boutique_id = null where email = 'dmouafo@gmail.com';
