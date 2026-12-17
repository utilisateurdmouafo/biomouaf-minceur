-- 17/12 : Dario a choisi « Oui, tout effacer » : on retire les traces des essais faits en ligne pendant la construction.
-- Sauvegarde complète faite avant (workflow « Sauvegarde et inventaire », 17/12).
-- Chaque suppression est ciblée et vérifiée (numéro + montant, nom exact) : rien d'autre ne bouge.
do $$
declare
  v_orders uuid[];
  v_test_client uuid;
begin
  select array_agg(id) into v_orders from public.orders
   where (number = 1 and total_fcfa = 12000) or (number = 2 and total_fcfa = 41100);

  if v_orders is not null then
    -- remet en stock les vrais produits de ces commandes d'essai (le Produit d'essai part de toute façon)
    update public.stock s set qty = s.qty + x.qty
      from (select o.boutique_id, i.product_id, sum(i.qty) as qty
              from public.orders o join public.order_items i on i.order_id = o.id
             where o.id = any(v_orders) and o.status <> 'annulee' group by 1, 2) x
     where s.boutique_id = x.boutique_id and s.product_id = x.product_id;
    delete from public.notifications where payload ->> 'order_id' = any(select unnest(v_orders)::text);
    delete from public.orders where id = any(v_orders); -- articles, étapes, livraison et codes partent avec
  end if;

  delete from public.stock where product_id in (select id from public.products where slug = 'produit-essai-test');
  delete from public.products p where p.slug = 'produit-essai-test'
     and not exists (select 1 from public.order_items i where i.product_id = p.id);

  delete from public.testimonials where display_name ilike 'aicha%' and added_by_staff and created_at::date = '2026-12-16';

  delete from public.appointments where status = 'annule' and starts_at = '2027-01-04 08:00:00+00' and created_at::date = '2026-12-16';

  select id into v_test_client from public.profiles where full_name = 'WhatsappTest' and role = 'client';
  if v_test_client is not null then
    delete from public.messages where client_id = v_test_client or sender_id = v_test_client;
    if not exists (select 1 from public.orders where client_id = v_test_client)
       and not exists (select 1 from public.appointments where client_id = v_test_client) then
      delete from auth.users where id = v_test_client; -- le profil et ses notifications partent avec
    end if;
  end if;
end $$;
