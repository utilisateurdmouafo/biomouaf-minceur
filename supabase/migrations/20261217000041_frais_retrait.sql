-- 17/12 : frais de retrait Mobile Money (Orange / MTN) ajoutés au total, pour que la boutique ne les perde pas.
-- Réglables par le gérant : pourcentage (avec un minimum) ou montant fixe. Arrondi aux 50 FCFA au-dessus.
alter table public.settings
  add column cashout_fee_mode text not null default 'pourcent' check (cashout_fee_mode in ('pourcent', 'fixe', 'aucun')),
  add column cashout_fee_percent numeric(4,2) not null default 1.5 check (cashout_fee_percent between 0 and 20),
  add column cashout_fee_min_fcfa integer not null default 50 check (cashout_fee_min_fcfa >= 0),
  add column cashout_fee_fixed_fcfa integer not null default 0 check (cashout_fee_fixed_fcfa >= 0);
alter table public.orders add column cashout_fee_fcfa integer not null default 0 check (cashout_fee_fcfa >= 0);

create or replace function public.cashout_fee(p_amount integer) returns integer
language sql stable security definer set search_path = public as $$
  select case s.cashout_fee_mode
    when 'fixe' then s.cashout_fee_fixed_fcfa
    when 'pourcent' then (ceil(greatest(s.cashout_fee_min_fcfa, p_amount * s.cashout_fee_percent / 100.0) / 50.0) * 50)::integer
    else 0 end
  from public.settings s where s.id
$$;
grant execute on function public.cashout_fee(integer) to anon, authenticated;

-- place_order : ajoute les frais de retrait Mobile Money au total.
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
  if p_operator is not null and p_operator not in ('orange','mtn') then raise exception 'opérateur inconnu'; end if;
  if v_code is not null and (length(v_code) < 4 or p_operator is null) then raise exception 'code de transaction invalide'; end if;
  perform public.expire_unpaid_orders();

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
                             contact_name, contact_phone, delivery_fee_fcfa, total_fcfa, payment_operator, status)
  values (v_client, v_boutique, p_mode, case when p_mode = 'retrait' then p_pickup_point_id end,
          case when p_mode = 'livraison' then p_zone_id end, case when p_mode = 'livraison' then v_zone.method end,
          v_city, case when p_mode = 'livraison' then p_quarter end, case when p_mode = 'livraison' then trim(p_address) end,
          v_name, p_contact_phone, v_fee, 0, p_operator, 'attente_paiement')
  returning id into v_order;

  for v_item in
    select (e->>'product_id')::uuid as product_id, sum((e->>'qty')::int)::int as qty
    from jsonb_array_elements(p_items) e group by 1 order by 1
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

  update public.orders set subtotal_fcfa = v_subtotal, cashout_fee_fcfa = public.cashout_fee(v_subtotal + v_fee),
         total_fcfa = v_subtotal + v_fee + public.cashout_fee(v_subtotal + v_fee) where id = v_order;
  -- code donné tout de suite (ancien parcours) : la commande passe en vérification, la boutique est prévenue
  if v_code is not null then
    update public.orders set payment_code = v_code, status = 'paiement_a_verifier' where id = v_order;
  end if;
  return v_order;
end $$;

grant execute on function public.place_order to authenticated;
