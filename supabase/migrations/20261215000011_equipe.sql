-- Équipe : le gérant donne un rôle à une adresse Google. À la première connexion
-- (ou tout de suite si le compte existe déjà) la personne reçoit ce rôle.

alter table public.profiles add column email text;
update public.profiles p set email = lower(u.email) from auth.users u where u.id = p.id and u.email is not null;
create index profiles_email_idx on public.profiles (email);

create table public.staff_invites (
  email text primary key check (email = lower(email) and email like '%@%'),
  role text not null check (role in ('dieteticien','dieteticienne_principale','boutique','livreur','gerant')),
  boutique_id uuid references public.boutiques(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.staff_invites enable row level security;
create policy staff_invites_gerant on public.staff_invites for select
  to authenticated using (public.auth_role() = 'gerant');

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare inv public.staff_invites;
begin
  select * into inv from public.staff_invites where email = lower(new.email);
  insert into public.profiles (id, phone, full_name, email, role, boutique_id)
  values (new.id,
          case when new.phone is null or new.phone = '' then null
               when left(new.phone, 1) = '+' then new.phone
               else '+' || new.phone end,
          left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
                        nullif(trim(new.raw_user_meta_data->>'name'), ''), ''), 120),
          lower(new.email),
          coalesce(inv.role, 'client'),
          inv.boutique_id)
  on conflict (id) do nothing;
  return new;
end $$;

-- Garde l'adresse du profil à jour si elle change chez Google
create or replace function public.sync_user_email() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set email = lower(new.email) where id = new.id;
  return new;
end $$;
create trigger on_auth_user_email
  after update of email on auth.users
  for each row when (new.email is distinct from old.email)
  execute function public.sync_user_email();

create or replace function public.check_staff_role(p_role text, p_boutique uuid) returns void
language plpgsql as $$
begin
  if coalesce(public.auth_role(), '') <> 'gerant' then raise exception 'réservé au gérant'; end if;
  if p_role not in ('client','dieteticien','dieteticienne_principale','boutique','livreur','gerant') then
    raise exception 'rôle inconnu';
  end if;
  if p_role in ('boutique','dieteticien') and p_boutique is null then
    raise exception 'une boutique doit être choisie';
  end if;
end $$;

create or replace function public.invite_staff(p_email text, p_role text, p_boutique uuid)
returns void language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(p_email));
begin
  perform public.check_staff_role(p_role, p_boutique);
  if p_role = 'client' then raise exception 'rôle inconnu'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'adresse invalide'; end if;
  insert into public.staff_invites (email, role, boutique_id) values (e, p_role, p_boutique)
  on conflict (email) do update set role = excluded.role, boutique_id = excluded.boutique_id;
  update public.profiles set role = p_role, boutique_id = p_boutique where email = e;
end $$;

create or replace function public.remove_invite(p_email text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.auth_role(), '') <> 'gerant' then raise exception 'réservé au gérant'; end if;
  delete from public.staff_invites where email = lower(trim(p_email));
end $$;

create or replace function public.set_staff_role(p_profile uuid, p_role text, p_boutique uuid)
returns void language plpgsql security definer set search_path = public as $$
declare cur text;
begin
  perform public.check_staff_role(p_role, p_boutique);
  select role into cur from public.profiles where id = p_profile for update;
  if cur is null then raise exception 'compte introuvable'; end if;
  if cur = 'gerant' and p_role <> 'gerant'
     and (select count(*) from public.profiles where role = 'gerant') <= 1 then
    raise exception 'il faut garder au moins un gérant';
  end if;
  update public.profiles set role = p_role,
    boutique_id = case when p_role in ('boutique','dieteticien','livreur') then p_boutique else null end
  where id = p_profile;
  -- l'invitation suit le rôle (retirer l'invitation quand on repasse en client)
  if p_role = 'client' then
    delete from public.staff_invites where email = (select email from public.profiles where id = p_profile);
  end if;
end $$;

-- Liste de l'équipe pour l'écran du gérant
create or replace function public.list_staff()
returns table (id uuid, full_name text, email text, phone text, role text, boutique_id uuid)
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(public.auth_role(), '') <> 'gerant' then raise exception 'réservé au gérant'; end if;
  return query select p.id, p.full_name, p.email, p.phone, p.role, p.boutique_id
    from public.profiles p where p.role <> 'client' order by p.role, p.full_name;
end $$;

revoke execute on function public.check_staff_role(text, uuid) from public, anon;
revoke execute on function public.invite_staff(text, text, uuid) from public, anon;
revoke execute on function public.remove_invite(text) from public, anon;
revoke execute on function public.set_staff_role(uuid, text, uuid) from public, anon;
revoke execute on function public.list_staff() from public, anon;
grant execute on function public.invite_staff(text, text, uuid), public.remove_invite(text),
  public.set_staff_role(uuid, text, uuid), public.list_staff() to authenticated;
