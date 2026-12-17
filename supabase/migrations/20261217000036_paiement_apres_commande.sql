-- 17/12 : paiement plus fiable. La commande est enregistrée AVANT le paiement (« en attente de paiement ») :
-- si la cliente quitte le site pour payer, rien n'est perdu ; elle donne son code ensuite depuis sa commande.
-- La boutique et le gérant ne sont prévenus qu'une fois le code donné (avec le bon montant).
-- Une commande jamais payée est annulée au bout de 24 h et son stock rendu.

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check check (status in (
  'attente_paiement','paiement_a_verifier','paiement_refuse','payee','preparation','pret_a_retirer','attribuee','expediee',
  'en_route','livree','retiree','annulee'));

-- Annule les commandes jamais payées depuis 24 h et rend leur stock
create or replace function public.expire_unpaid_orders() returns void
language plpgsql security definer set search_path = public as $$
declare v record;
begin
  for v in select id, boutique_id from public.orders
            where status = 'attente_paiement' and created_at < now() - interval '24 hours' for update skip locked loop
    update public.stock s set qty = s.qty + i.qty from public.order_items i
     where i.order_id = v.id and s.product_id = i.product_id and s.boutique_id = v.boutique_id;
    update public.orders set status = 'annulee' where id = v.id;
  end loop;
end $$;
revoke execute on function public.expire_unpaid_orders from public, anon, authenticated;

-- place_order : le code devient facultatif. Sans code : « en attente de paiement ».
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

  update public.orders set subtotal_fcfa = v_subtotal, total_fcfa = v_subtotal + v_fee where id = v_order;
  -- code donné tout de suite (ancien parcours) : la commande passe en vérification, la boutique est prévenue
  if v_code is not null then
    update public.orders set payment_code = v_code, status = 'paiement_a_verifier' where id = v_order;
  end if;
  return v_order;
end $$;

-- La cliente donne son code (première fois ou après un refus)
create or replace function public.resubmit_payment(p_order uuid, p_operator text, p_payment_code text) returns void
language plpgsql security definer set search_path = public as $$
declare v_code text := public.normalize_payment_code(p_payment_code);
begin
  if p_operator not in ('orange','mtn') then raise exception 'opérateur inconnu'; end if;
  if v_code is null or length(v_code) < 4 then raise exception 'code de transaction invalide'; end if;
  update public.orders set payment_operator = p_operator, payment_code = v_code, payment_rejection_reason = null,
         status = 'paiement_a_verifier'
   where id = p_order and client_id = auth.uid() and status in ('attente_paiement', 'paiement_refuse');
  if not found then raise exception 'commande introuvable ou déjà payée'; end if;
end $$;

-- Annulation par la cliente : aussi possible avant d'avoir payé
create or replace function public.cancel_order(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_order public.orders;
begin
  select * into v_order from public.orders where id = p_order for update;
  if v_order.id is null or (v_order.client_id <> auth.uid() and coalesce(public.auth_role(), '') <> 'gerant'
      and not (public.auth_role() = 'boutique' and v_order.boutique_id = public.auth_boutique())) then
    raise exception 'commande introuvable';
  end if;
  if v_order.status not in ('attente_paiement','paiement_a_verifier','paiement_refuse') then
    raise exception 'une commande payée ne peut plus être annulée';
  end if;
  update public.stock s set qty = s.qty + i.qty from public.order_items i
   where i.order_id = p_order and s.product_id = i.product_id and s.boutique_id = v_order.boutique_id;
  update public.orders set status = 'annulee', payment_code = null where id = p_order;
end $$;

-- Alertes : la boutique et le gérant sont prévenus quand le code de paiement arrive (montant exact),
-- plus à la création (la commande n'est pas encore payée).
create or replace function public.notify_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if tg_op = 'INSERT' then
    if new.status = 'paiement_a_verifier' then -- commandes créées directement payées (devis, anciens parcours)
      for r in select id from public.profiles where (role = 'boutique' and boutique_id = new.boutique_id) or role = 'gerant' loop
        perform public.notify(r.id, 'commande_nouvelle', jsonb_build_object('order_id', new.id, 'number', new.number, 'total', new.total_fcfa));
      end loop;
    end if;
  elsif new.status is distinct from old.status then
    if old.status = 'attente_paiement' and new.status = 'paiement_a_verifier' then
      for r in select id from public.profiles where (role = 'boutique' and boutique_id = new.boutique_id) or role = 'gerant' loop
        perform public.notify(r.id, 'commande_nouvelle', jsonb_build_object('order_id', new.id, 'number', new.number, 'total', new.total_fcfa));
      end loop;
    elsif not (old.status = 'attente_paiement' and new.status = 'annulee') then
      perform public.notify(new.client_id, 'commande_statut',
        jsonb_build_object('order_id', new.id, 'number', new.number, 'status', new.status, 'reason', new.payment_rejection_reason));
    end if;
    if new.status = 'livree' then
      for r in select id from public.profiles where (role = 'boutique' and boutique_id = new.boutique_id) or role = 'gerant' loop
        perform public.notify(r.id, 'commande_livree', jsonb_build_object('order_id', new.id, 'number', new.number));
      end loop;
    end if;
  end if;
  return new;
end $$;

grant execute on function public.place_order, public.resubmit_payment, public.cancel_order to authenticated;
