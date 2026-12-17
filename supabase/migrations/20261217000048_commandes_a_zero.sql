-- 17/12 20:18 (Dario) : « Réinitialise toutes les commandes, qu'on redémarre à zéro ».
-- Sauvegarde complète faite juste avant (workflow « Sauvegarde et inventaire », run 50148452677, gardée 30 jours).
-- On efface TOUTES les commandes (articles, étapes, livraisons et codes de paiement partent avec), leurs alertes,
-- on remet en stock ce qu'elles avaient pris (sauf commandes déjà annulées, dont le stock est déjà revenu),
-- et la numérotation repart à 1. Produits, comptes, rendez-vous et devis ne bougent pas.
do $$
begin
  update public.stock s set qty = s.qty + x.qty
    from (select o.boutique_id, i.product_id, sum(i.qty) as qty
            from public.orders o join public.order_items i on i.order_id = o.id
           where o.status <> 'annulee' group by 1, 2) x
   where s.boutique_id = x.boutique_id and s.product_id = x.product_id;

  delete from public.notifications where payload ? 'order_id';
  update public.quotes set order_id = null where order_id is not null;
  delete from public.orders;
end $$;

alter table public.orders alter column number restart with 1;
