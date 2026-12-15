-- Applique les invitations aux comptes déjà créés avec une adresse confirmée (ex. premier passage Google)
select public.apply_staff_invite(id) from auth.users where email_confirmed_at is not null;
