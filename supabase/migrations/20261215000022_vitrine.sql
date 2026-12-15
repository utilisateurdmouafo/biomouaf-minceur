-- Vitrine (15/12, demande de Dario) : badges automatiques, bandeau d'annonce et produit mis en avant.
-- « Nouveau » : ajouté depuis moins de 30 jours, ou forcé (is_new). « Top vente » : parmi les plus vendus, ou forcé (is_top).
alter table public.products add column is_top boolean not null default false;

alter table public.settings
  add column announcement_fr text not null default 'Livraison partout au Cameroun · Retrait à Yaoundé',
  add column announcement_en text not null default 'Delivery all over Cameroon · Pick-up in Yaoundé',
  add column featured_product_id uuid references public.products(id) on delete set null;

-- Les plus vendus (commandes payées ou plus loin), sans montrer les commandes elles-mêmes.
create or replace function public.best_sellers(n integer default 4)
returns table (product_id uuid, sold bigint)
language sql stable security definer set search_path = public as $$
  select oi.product_id, sum(oi.qty)::bigint as sold
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  join public.products p on p.id = oi.product_id and p.active
  where o.status not in ('paiement_a_verifier', 'paiement_refuse', 'annulee')
  group by oi.product_id
  order by sold desc, oi.product_id
  limit greatest(least(n, 20), 0)
$$;
revoke all on function public.best_sellers(integer) from public;
grant execute on function public.best_sellers(integer) to anon, authenticated;
