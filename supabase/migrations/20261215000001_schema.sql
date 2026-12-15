-- Tâche 1 : modèle de données de base
create extension if not exists pgcrypto;

create table public.boutiques (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null,
  address text not null default '',
  phone text not null default '',
  orange_money_number text,
  mtn_money_number text,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text unique,
  full_name text not null default '',
  role text not null default 'client'
    check (role in ('client','dieteticien','dieteticienne_principale','boutique','livreur','gerant')),
  boutique_id uuid references public.boutiques(id) on delete set null,
  available boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.pickup_points (
  id uuid primary key default gen_random_uuid(),
  city text not null,
  name text not null,
  address text not null default '',
  boutique_id uuid references public.boutiques(id) on delete set null,
  active boolean not null default true
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_fr text not null,
  name_en text not null,
  desc_fr text not null default '',
  desc_en text not null default '',
  price_fcfa integer not null check (price_fcfa >= 0),
  active boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  position integer not null default 0
);
create index on public.product_images (product_id, position);

create table public.stock (
  product_id uuid not null references public.products(id) on delete cascade,
  boutique_id uuid not null references public.boutiques(id) on delete cascade,
  qty integer not null default 0 check (qty >= 0),
  primary key (product_id, boutique_id)
);

-- Rôle et boutique de l'utilisateur connecté (security definer : évite la récursion RLS)
create or replace function public.auth_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.auth_boutique() returns uuid
language sql stable security definer set search_path = public as $$
  select boutique_id from public.profiles where id = auth.uid()
$$;

-- Profil client créé automatiquement à la première connexion
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, phone)
  values (new.id, case when new.phone is null or new.phone = '' then null
                       when left(new.phone, 1) = '+' then new.phone
                       else '+' || new.phone end)
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Seul le gérant change un rôle, une boutique ou un téléphone
create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role
      or new.boutique_id is distinct from old.boutique_id
      or new.phone is distinct from old.phone)
     and auth.uid() is not null
     and coalesce(public.auth_role(), '') <> 'gerant' then
    raise exception 'seul le gérant peut changer un rôle';
  end if;
  return new;
end $$;

create trigger protect_profile_fields
  before update on public.profiles
  for each row execute function public.protect_profile_fields();
