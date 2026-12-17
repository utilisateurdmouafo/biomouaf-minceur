-- La boutique (ou le gérant) coche chaque article d'une commande : « J'ai » ou « Je n'ai pas ».
-- null = pas encore vérifié. Un article manquant prévient la cliente.

alter table public.order_items add column available boolean;

create or replace function public.set_item_availability(p_order uuid, p_product uuid, p_available boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  v public.orders := public.lock_shop_order(p_order);
  item public.order_items;
begin
  if v.status in ('livree', 'retiree', 'annulee') then raise exception 'commande déjà terminée'; end if;
  update public.order_items set available = p_available
  where order_id = p_order and product_id = p_product
  returning * into item;
  if item.order_id is null then raise exception 'article introuvable'; end if;
  if p_available is false then
    perform public.notify(v.client_id, 'article_indisponible',
      jsonb_build_object('order_id', v.id, 'number', v.number, 'name', item.name));
  end if;
end $$;
revoke execute on function public.set_item_availability(uuid, uuid, boolean) from public, anon;
grant execute on function public.set_item_availability(uuid, uuid, boolean) to authenticated;
