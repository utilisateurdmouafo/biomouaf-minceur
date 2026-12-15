-- Tâche 4 : zones de livraison, commandes, place_order

-- Zones de livraison par ville (gérées par le gérant, tâche 11). La zone indique la boutique qui sert ces quartiers.
create table public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  city text not null,
  name text not null,
  fee_fcfa integer not null check (fee_fcfa >= 0),
  boutique_id uuid not null references public.boutiques(id),
  -- livreurs Biomouaf, ou envoi par agence de voyage (villes sans boutique)
  method text not null default 'livreur' check (method in ('livreur','agence')),
  active boolean not null default true,
  unique (city, name)
);

create table public.zone_quarters (
  zone_id uuid not null references public.delivery_zones(id) on delete cascade,
  quarter text not null,
  primary key (zone_id, quarter)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  client_id uuid not null references public.profiles(id),
  boutique_id uuid not null references public.boutiques(id),
  mode text not null check (mode in ('livraison','retrait')),
  pickup_point_id uuid references public.pickup_points(id),
  zone_id uuid references public.delivery_zones(id),
  delivery_method text check (delivery_method in ('livreur','agence')),
  city text,
  quarter text,
  address text,
  contact_name text not null default '',
  contact_phone text,
  subtotal_fcfa integer not null default 0 check (subtotal_fcfa >= 0),
  delivery_fee_fcfa integer not null default 0 check (delivery_fee_fcfa >= 0),
  total_fcfa integer not null check (total_fcfa >= 0),
  status text not null default 'paiement_a_verifier' check (status in (
    'paiement_a_verifier','paiement_refuse','payee','preparation','pret_a_retirer','attribuee','expediee',
    'en_route','livree','retiree','annulee')),
  payment_operator text check (payment_operator in ('orange','mtn')),
  payment_code text,
  payment_rejection_reason text,
  agency_name text,
  shipment_number text,
  quote_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((mode = 'retrait' and pickup_point_id is not null) or (mode = 'livraison' and zone_id is not null) or quote_id is not null)
);
create unique index orders_payment_code_key on public.orders (payment_code) where payment_code is not null;
create index on public.orders (client_id, created_at desc);
create index on public.orders (boutique_id, status);

create table public.order_items (
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  name text not null,
  unit_price_fcfa integer not null check (unit_price_fcfa >= 0),
  qty integer not null check (qty > 0),
  primary key (order_id, product_id)
);

-- Historique des statuts : le client voit chaque étape
create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null,
  note text,
  actor_id uuid,
  created_at timestamptz not null default now()
);
create index on public.order_events (order_id, created_at);

-- AFTER pour l'insertion (la ligne doit exister), BEFORE pour la mise à jour (updated_at)
create or replace function public.log_order_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.order_events (order_id, status, actor_id) values (new.id, new.status, auth.uid());
  return null;
end $$;
create trigger orders_log_insert after insert on public.orders for each row execute function public.log_order_insert();
create or replace function public.log_order_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    new.updated_at := now();
    insert into public.order_events (order_id, status, note, actor_id)
    values (new.id, new.status, case when new.status = 'paiement_refuse' then new.payment_rejection_reason end, auth.uid());
  end if;
  return new;
end $$;
create trigger orders_log_update before update on public.orders for each row execute function public.log_order_update();

create or replace function public.normalize_payment_code(code text) returns text
language sql immutable as $$ select nullif(upper(regexp_replace(coalesce(code, ''), '\s', '', 'g')), '') $$;

/**
 * Passe une commande pour le client connecté. Les prix et frais viennent de la base, jamais du navigateur.
 * Le stock de la boutique est décrémenté dans la même transaction (verrou ligne : jamais négatif).
 */
create or replace function public.place_order(
  p_items jsonb, p_mode text, p_pickup_point_id uuid, p_zone_id uuid, p_quarter text, p_address text,
  p_contact_phone text, p_operator text, p_payment_code text, p_contact_name text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_client uuid := auth.uid();
  v_boutique uuid;
  v_zone public.delivery_zones;
  v_city text;
  v_fee integer := 0;
  v_subtotal integer := 0;
  v_order uuid;
  v_item record;
  v_code text := public.normalize_payment_code(p_payment_code);
  v_name text;
begin
  if v_client is null then raise exception 'connexion requise'; end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then raise exception 'panier vide'; end if;
  if p_operator not in ('orange','mtn') then raise exception 'opérateur inconnu'; end if;
  if v_code is null or length(v_code) < 4 then raise exception 'code de transaction invalide'; end if;

  if p_mode = 'retrait' then
    select boutique_id, city into v_boutique, v_city from public.pickup_points where id = p_pickup_point_id and active;
    if v_boutique is null then raise exception 'point de retrait inconnu'; end if;
  elsif p_mode = 'livraison' then
    select * into v_zone from public.delivery_zones where id = p_zone_id and active;
    if v_zone.id is null then raise exception 'zone de livraison inconnue'; end if;
    if coalesce(trim(p_address), '') = '' then raise exception 'adresse requise'; end if;
    v_boutique := v_zone.boutique_id; v_fee := v_zone.fee_fcfa; v_city := v_zone.city;
  else
    raise exception 'mode inconnu';
  end if;

  v_name := coalesce(nullif(trim(p_contact_name), ''), (select full_name from public.profiles where id = v_client), '');

  insert into public.orders (client_id, boutique_id, mode, pickup_point_id, zone_id, delivery_method, city, quarter, address,
                             contact_name, contact_phone, delivery_fee_fcfa, total_fcfa, payment_operator, payment_code)
  values (v_client, v_boutique, p_mode, case when p_mode = 'retrait' then p_pickup_point_id end,
          case when p_mode = 'livraison' then p_zone_id end, case when p_mode = 'livraison' then v_zone.method end,
          v_city, case when p_mode = 'livraison' then p_quarter end, case when p_mode = 'livraison' then trim(p_address) end,
          v_name, p_contact_phone, v_fee, 0, p_operator, v_code)
  returning id into v_order;

  for v_item in
    select (e->>'product_id')::uuid as product_id, sum((e->>'qty')::int)::int as qty
    from jsonb_array_elements(p_items) e group by 1 order by 1  -- ordre fixe : pas d'interblocage
  loop
    if v_item.qty is null or v_item.qty <= 0 or v_item.qty > 100 then raise exception 'quantité invalide'; end if;
    insert into public.order_items (order_id, product_id, name, unit_price_fcfa, qty)
    select v_order, p.id, p.name_fr, p.price_fcfa, v_item.qty from public.products p where p.id = v_item.product_id and p.active;
    if not found then raise exception 'produit indisponible'; end if;
    update public.stock set qty = qty - v_item.qty
     where product_id = v_item.product_id and boutique_id = v_boutique and qty >= v_item.qty;
    if not found then raise exception 'stock insuffisant'; end if;
    v_subtotal := v_subtotal + v_item.qty * (select price_fcfa from public.products where id = v_item.product_id);
  end loop;

  update public.orders set subtotal_fcfa = v_subtotal, total_fcfa = v_subtotal + v_fee where id = v_order;
  return v_order;
end $$;

-- Le client renvoie un nouveau code après un paiement refusé
create or replace function public.resubmit_payment(p_order uuid, p_operator text, p_payment_code text) returns void
language plpgsql security definer set search_path = public as $$
declare v_code text := public.normalize_payment_code(p_payment_code);
begin
  if v_code is null or length(v_code) < 4 then raise exception 'code de transaction invalide'; end if;
  update public.orders set payment_operator = p_operator, payment_code = v_code, payment_rejection_reason = null,
         status = 'paiement_a_verifier'
   where id = p_order and client_id = auth.uid() and status = 'paiement_refuse';
  if not found then raise exception 'commande introuvable ou déjà payée'; end if;
end $$;

-- Annulation par le client : seulement tant que le paiement n'est pas validé ; le stock est rendu
create or replace function public.cancel_order(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_order public.orders;
begin
  select * into v_order from public.orders where id = p_order for update;
  if v_order.id is null or (v_order.client_id <> auth.uid() and coalesce(public.auth_role(), '') <> 'gerant'
      and not (public.auth_role() = 'boutique' and v_order.boutique_id = public.auth_boutique())) then
    raise exception 'commande introuvable';
  end if;
  if v_order.status not in ('paiement_a_verifier','paiement_refuse') then
    raise exception 'une commande payée ne peut plus être annulée';
  end if;
  update public.stock s set qty = s.qty + i.qty from public.order_items i
   where i.order_id = p_order and s.product_id = i.product_id and s.boutique_id = v_order.boutique_id;
  update public.orders set status = 'annulee', payment_code = null where id = p_order;
end $$;

-- Accès
alter table public.delivery_zones enable row level security;
alter table public.zone_quarters enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;

create policy zones_read on public.delivery_zones for select using (active or public.auth_role() = 'gerant');
create policy zones_write on public.delivery_zones for all using (public.auth_role() = 'gerant') with check (public.auth_role() = 'gerant');
create policy quarters_read on public.zone_quarters for select using (true);
create policy quarters_write on public.zone_quarters for all using (public.auth_role() = 'gerant') with check (public.auth_role() = 'gerant');

create or replace function public.can_read_order(p_order uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.orders o where o.id = p_order and (
      o.client_id = auth.uid()
      or public.auth_role() = 'gerant'
      or (public.auth_role() = 'boutique' and o.boutique_id = public.auth_boutique())
    ))
$$;

create policy orders_read on public.orders for select using (public.can_read_order(id));
create policy order_items_read on public.order_items for select using (public.can_read_order(order_id));
create policy order_events_read on public.order_events for select using (public.can_read_order(order_id));
-- Aucune écriture directe : uniquement via les fonctions ci-dessus et celles des tâches suivantes
revoke insert, update, delete on public.orders, public.order_items, public.order_events from authenticated, anon;

grant select on public.delivery_zones, public.zone_quarters to anon, authenticated;
grant execute on function public.place_order, public.resubmit_payment, public.cancel_order to authenticated;
revoke execute on function public.place_order, public.resubmit_payment, public.cancel_order from anon, public;
