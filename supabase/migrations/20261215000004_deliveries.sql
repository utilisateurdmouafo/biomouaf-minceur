-- Tâche 5 : livraisons et actions de la boutique

create table public.deliveries (
  order_id uuid primary key references public.orders(id) on delete cascade,
  livreur_id uuid not null references public.profiles(id),
  assigned_at timestamptz not null default now(),
  status text not null default 'attribuee' check (status in ('attribuee','en_route','livree')),
  updated_at timestamptz not null default now()
);
create index on public.deliveries (livreur_id, status);
alter table public.deliveries enable row level security;
revoke insert, update, delete on public.deliveries from authenticated, anon;

-- La boutique de la commande (ou le gérant) est-elle l'utilisateur connecté ?
create or replace function public.is_order_shop(p_boutique uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.auth_role() = 'gerant' or (public.auth_role() = 'boutique' and public.auth_boutique() = p_boutique), false)
$$;

-- Verrouille la commande et vérifie que l'appelant est sa boutique
create or replace function public.lock_shop_order(p_order uuid) returns public.orders
language plpgsql security definer set search_path = public as $$
declare v public.orders;
begin
  select * into v from public.orders where id = p_order for update;
  if v.id is null or not public.is_order_shop(v.boutique_id) then raise exception 'action réservée à la boutique'; end if;
  return v;
end $$;

create or replace function public.validate_payment(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v public.orders := public.lock_shop_order(p_order);
begin
  if v.status <> 'paiement_a_verifier' then raise exception 'aucun paiement à vérifier'; end if;
  update public.orders set status = 'payee' where id = p_order;
end $$;

create or replace function public.reject_payment(p_order uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare v public.orders := public.lock_shop_order(p_order);
begin
  if v.status <> 'paiement_a_verifier' then raise exception 'aucun paiement à vérifier'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'motif requis'; end if;
  update public.orders set status = 'paiement_refuse', payment_rejection_reason = trim(p_reason) where id = p_order;
end $$;

create or replace function public.list_available_livreurs() returns table (id uuid, full_name text, phone text, boutique_id uuid)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.phone, p.boutique_id from public.profiles p
  where p.role = 'livreur' and p.available
    and public.auth_role() in ('boutique','gerant')
    and (public.auth_role() = 'gerant' or p.boutique_id is null or p.boutique_id = public.auth_boutique())
  order by p.full_name
$$;

create or replace function public.assign_livreur(p_order uuid, p_livreur uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v public.orders := public.lock_shop_order(p_order);
begin
  if v.status not in ('payee','preparation','attribuee') then raise exception 'la commande doit être payée'; end if;
  if v.mode <> 'livraison' or v.delivery_method <> 'livreur' then raise exception 'commande sans livraison par livreur'; end if;
  if not exists (select 1 from public.profiles where id = p_livreur and role = 'livreur' and available) then
    raise exception 'livreur indisponible';
  end if;
  insert into public.deliveries (order_id, livreur_id) values (p_order, p_livreur)
  on conflict (order_id) do update set livreur_id = excluded.livreur_id, assigned_at = now(), status = 'attribuee', updated_at = now();
  update public.orders set status = 'attribuee' where id = p_order;
end $$;

create or replace function public.mark_preparing(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v public.orders := public.lock_shop_order(p_order);
begin
  if v.status <> 'payee' then raise exception 'la commande doit être payée'; end if;
  update public.orders set status = 'preparation' where id = p_order;
end $$;

create or replace function public.mark_ready_for_pickup(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v public.orders := public.lock_shop_order(p_order);
begin
  if v.mode <> 'retrait' or v.status not in ('payee','preparation') then raise exception 'commande non prête'; end if;
  update public.orders set status = 'pret_a_retirer' where id = p_order;
end $$;

create or replace function public.mark_picked_up(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v public.orders := public.lock_shop_order(p_order);
begin
  if v.status <> 'pret_a_retirer' then raise exception 'commande non prête à retirer'; end if;
  update public.orders set status = 'retiree' where id = p_order;
end $$;

create or replace function public.mark_shipped(p_order uuid, p_agency text, p_shipment text) returns void
language plpgsql security definer set search_path = public as $$
declare v public.orders := public.lock_shop_order(p_order);
begin
  if v.mode <> 'livraison' or v.delivery_method <> 'agence' or v.status not in ('payee','preparation') then
    raise exception 'commande non expédiable par agence';
  end if;
  if coalesce(trim(p_agency), '') = '' or coalesce(trim(p_shipment), '') = '' then raise exception 'agence et numéro requis'; end if;
  update public.orders set status = 'expediee', agency_name = trim(p_agency), shipment_number = trim(p_shipment) where id = p_order;
end $$;

-- Lecture des livraisons : le livreur concerné, la boutique de la commande, le gérant
create policy deliveries_read on public.deliveries for select using (
  livreur_id = auth.uid() or exists (select 1 from public.orders o where o.id = order_id and public.is_order_shop(o.boutique_id))
);

-- Le livreur lit les commandes qui lui sont attribuées
create or replace function public.can_read_order(p_order uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.orders o where o.id = p_order and (
      o.client_id = auth.uid()
      or public.is_order_shop(o.boutique_id)
      or exists (select 1 from public.deliveries d where d.order_id = o.id and d.livreur_id = auth.uid())
    ))
$$;

do $$
declare f text;
begin
  foreach f in array array['validate_payment(uuid)','reject_payment(uuid,text)','list_available_livreurs()','assign_livreur(uuid,uuid)',
    'mark_preparing(uuid)','mark_ready_for_pickup(uuid)','mark_picked_up(uuid)','mark_shipped(uuid,text,text)','lock_shop_order(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
