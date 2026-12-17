-- 17/12 (Dario) : ajouter une personne de l'équipe par son NUMÉRO (connexion par code WhatsApp), pas seulement
-- par adresse Google, et lui donner un NOM qui sera retenu sur le site.
-- Le rôle s'applique dès que le numéro est prouvé (code saisi) : tout de suite si le compte existe déjà.
-- On ne se fie qu'au numéro prouvé d'auth.users, jamais au numéro tapé dans un profil.

alter table public.staff_invites add column if not exists full_name text check (full_name is null or length(full_name) <= 120);

create table public.staff_phone_invites (
  phone text primary key check (phone ~ '^\+2376[0-9]{8}$'),
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  role text not null check (role in ('dieteticien','dieteticienne_principale','boutique','livreur','gerant')),
  boutique_id uuid references public.boutiques(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.staff_phone_invites enable row level security;
create policy staff_phone_invites_gerant on public.staff_phone_invites for select
  to authenticated using (public.auth_role() = 'gerant');
grant select on public.staff_phone_invites to authenticated;
grant all on public.staff_phone_invites to service_role;

-- 680611118, 680 61 11 18, 237680611118, +237 680 61 11 18 -> +237680611118 (null si ce n'est pas un mobile camerounais)
create or replace function public.normalize_cm_phone(p text) returns text
language sql immutable as $$
  select case
    when d ~ '^6[0-9]{8}$' then '+237' || d
    when d ~ '^2376[0-9]{8}$' then '+' || d
    else null end
  from (select regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g') as d) x
$$;

-- Rôle et nom donnés par le gérant, appliqués au compte dont le numéro est prouvé
create or replace function public.apply_staff_phone_invite(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare inv public.staff_phone_invites;
begin
  select i.* into inv from public.staff_phone_invites i join auth.users u on '+' || ltrim(u.phone, '+') = i.phone
  where u.id = p_user and u.phone_confirmed_at is not null;
  if inv.phone is null then return; end if;
  perform set_config('app.system_write', 'on', true);
  update public.profiles set role = inv.role, boutique_id = inv.boutique_id, full_name = inv.full_name
  where id = p_user and role = 'client';
  perform set_config('app.system_write', '', true);
end $$;
revoke execute on function public.apply_staff_phone_invite(uuid) from public, anon, authenticated;

create or replace function public.on_phone_confirmed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.apply_staff_phone_invite(new.id);
  return new;
end $$;
-- nom en « zz_ » : passe après la création du profil (les déclencheurs s'exécutent par ordre alphabétique)
drop trigger if exists zz_on_auth_user_phone_invite on auth.users;
create trigger zz_on_auth_user_phone_invite
  after insert or update of phone, phone_confirmed_at on auth.users
  for each row when (new.phone_confirmed_at is not null)
  execute function public.on_phone_confirmed();

create or replace function public.invite_staff_phone(p_phone text, p_name text, p_role text, p_boutique uuid)
returns void language plpgsql security definer set search_path = public as $$
declare ph text := public.normalize_cm_phone(p_phone);
        nm text := left(trim(coalesce(p_name, '')), 120);
        uid uuid;
begin
  perform public.check_staff_role(p_role, p_boutique);
  if p_role = 'client' then raise exception 'rôle inconnu'; end if;
  if ph is null then raise exception 'numéro invalide'; end if;
  if nm = '' then raise exception 'nom manquant'; end if;
  insert into public.staff_phone_invites (phone, full_name, role, boutique_id) values (ph, nm, p_role, p_boutique)
  on conflict (phone) do update set full_name = excluded.full_name, role = excluded.role, boutique_id = excluded.boutique_id;
  select u.id into uid from auth.users u where '+' || ltrim(u.phone, '+') = ph and u.phone_confirmed_at is not null;
  if uid is not null then
    perform set_config('app.system_write', 'on', true);
    update public.profiles set role = p_role, full_name = nm,
      boutique_id = case when p_role in ('boutique','dieteticien','livreur') then p_boutique else null end
    where id = uid;
    perform set_config('app.system_write', '', true);
  end if;
end $$;

create or replace function public.remove_phone_invite(p_phone text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.auth_role(), '') <> 'gerant' then raise exception 'réservé au gérant'; end if;
  delete from public.staff_phone_invites where phone = public.normalize_cm_phone(p_phone);
end $$;

-- Invitation par adresse Google : nom facultatif, appliqué à la connexion s'il est donné
create or replace function public.apply_staff_invite(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare inv public.staff_invites;
begin
  select i.* into inv from public.staff_invites i join auth.users u on lower(u.email) = i.email
  where u.id = p_user and u.email_confirmed_at is not null;
  if inv.email is null then return; end if;
  perform set_config('app.system_write', 'on', true);
  update public.profiles set role = inv.role, boutique_id = inv.boutique_id,
    full_name = coalesce(nullif(trim(inv.full_name), ''), full_name)
  where id = p_user and role = 'client';
  perform set_config('app.system_write', '', true);
end $$;
revoke execute on function public.apply_staff_invite(uuid) from public, anon, authenticated;

create or replace function public.invite_staff_named(p_email text, p_name text, p_role text, p_boutique uuid)
returns void language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(p_email)); nm text := nullif(left(trim(coalesce(p_name, '')), 120), '');
begin
  perform public.invite_staff(p_email, p_role, p_boutique);
  update public.staff_invites set full_name = nm where email = e;
  if nm is not null then
    perform set_config('app.system_write', 'on', true);
    update public.profiles p set full_name = nm
    from auth.users u where u.id = p.id and lower(u.email) = e and u.email_confirmed_at is not null;
    perform set_config('app.system_write', '', true);
  end if;
end $$;

revoke execute on function public.invite_staff_phone(text, text, text, uuid) from public, anon;
revoke execute on function public.remove_phone_invite(text) from public, anon;
revoke execute on function public.invite_staff_named(text, text, text, uuid) from public, anon;
grant execute on function public.invite_staff_phone(text, text, text, uuid), public.remove_phone_invite(text),
  public.invite_staff_named(text, text, text, uuid) to authenticated;
grant execute on function public.normalize_cm_phone(text) to authenticated;
