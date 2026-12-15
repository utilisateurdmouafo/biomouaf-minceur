-- Produits « Nouveau » et en promotion (pourcentage choisi par le gérant).
-- Le prix réduit est calculé par la base (arrondi aux 50 FCFA) et c'est lui que la commande enregistre.
alter table public.products
  add column is_new boolean not null default false,
  add column promo_percent integer not null default 0 check (promo_percent between 0 and 90),
  add column sale_price_fcfa integer generated always as (
    case when promo_percent > 0 then (round(price_fcfa * (100 - promo_percent) / 100.0 / 50) * 50)::integer else price_fcfa end
  ) stored;

-- place_order : identique à la version d'origine, mais au prix réduit.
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
    select v_order, p.id, p.name_fr, p.sale_price_fcfa, v_item.qty from public.products p where p.id = v_item.product_id and p.active;
    if not found then raise exception 'produit indisponible'; end if;
    update public.stock set qty = qty - v_item.qty
     where product_id = v_item.product_id and boutique_id = v_boutique and qty >= v_item.qty;
    if not found then raise exception 'stock insuffisant'; end if;
    v_subtotal := v_subtotal + v_item.qty * (select sale_price_fcfa from public.products where id = v_item.product_id);
  end loop;

  update public.orders set subtotal_fcfa = v_subtotal, total_fcfa = v_subtotal + v_fee where id = v_order;
  return v_order;
end $$;
