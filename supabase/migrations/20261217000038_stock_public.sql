-- 17/12 : le panier vérifie le stock de la boutique choisie AVANT de commander (Dario bloqué : stock saisi
-- seulement à Douala, commande livrée depuis Odza). Quantités disponibles par boutique, pour les produits visibles.
create or replace function public.available_stock() returns table (product_id uuid, boutique_id uuid, qty integer)
language sql stable security definer set search_path = public as $$
  select s.product_id, s.boutique_id, s.qty from public.stock s join public.products p on p.id = s.product_id where p.active
$$;
revoke execute on function public.available_stock from public;
grant execute on function public.available_stock to anon, authenticated;
