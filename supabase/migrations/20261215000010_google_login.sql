-- Connexion Google : le profil reprend le nom donné par Google (le téléphone reste vide,
-- le client le donne à sa première commande).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, phone, full_name)
  values (new.id,
          case when new.phone is null or new.phone = '' then null
               when left(new.phone, 1) = '+' then new.phone
               else '+' || new.phone end,
          left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
                        nullif(trim(new.raw_user_meta_data->>'name'), ''), ''), 120))
  on conflict (id) do nothing;
  return new;
end $$;
