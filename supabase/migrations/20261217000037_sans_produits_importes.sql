-- 17/12 : choix de Dario (« Tout supprimer sauf BIO SLIM TEA ») : on retire les 13 produits copiés depuis Facebook
-- le 15/12 (data/catalogue/produits.csv). Seuls les produits ajoutés à la main dans l'admin restent.
-- Sauvegarde faite juste avant (workflow « Sauvegarde et inventaire », 17/12 ~08:35).
-- Un produit déjà commandé n'est jamais supprimé (il serait seulement à cacher).
do $$
declare v_slugs text[] := array[
  'programme-minceur-equilibre-metabolique','pack-ventre-plat-promo','gelules-ventre-plat','gelules-coupe-faim-cafe-vert',
  'tisane-detox-ventre-plat','slim-green-coffee','programme-minceur-4-semaines','programme-detox-7-jours','gamme-minceur-ventre',
  'gamme-minceur-bras-cuisses','the-minceur-ventre-plat-express-14-jours','coenzyme-q10','omega-3','duozi-prostate-health',
  'collagene-eclaircissant-vitamine-c','collagen-with-burn','perruque-blonde','perruque-noire-longue-ondulee','perruque-auburn',
  'perruque-bordeaux'];
begin
  delete from public.stock where product_id in (select p.id from public.products p where p.slug = any(v_slugs)
    and not exists (select 1 from public.order_items i where i.product_id = p.id));
  delete from public.products p where p.slug = any(v_slugs)
    and not exists (select 1 from public.order_items i where i.product_id = p.id); -- photos et témoignages liés partent avec
end $$;
