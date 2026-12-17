-- 17/12 : « Une erreur est survenue » à la connexion par numéro (Supabase : profiles_phone_key, 23505).
-- Un compte Google avait déjà enregistré ce numéro dans son profil (formulaire de commande). Créer le compte
-- « numéro » insérait le même numéro dans un 2e profil : refus, et l'envoi du code échouait.
-- Le numéro n'étant pas encore prouvé à la création (le code n'est pas encore saisi), on ne le prend pas à l'autre
-- profil : le nouveau profil est créé sans numéro. Le numéro du compte reste visible dans auth.users.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare p text := case when new.phone is null or new.phone = '' then null
                       when left(new.phone, 1) = '+' then new.phone
                       else '+' || new.phone end;
begin
  if p is not null and exists (select 1 from public.profiles where phone = p) then p := null; end if;
  insert into public.profiles (id, phone, full_name, email)
  values (new.id, p,
          left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
                        nullif(trim(new.raw_user_meta_data->>'name'), ''), ''), 120),
          lower(new.email))
  on conflict (id) do nothing;
  perform public.apply_staff_invite(new.id);
  return new;
end $$;
