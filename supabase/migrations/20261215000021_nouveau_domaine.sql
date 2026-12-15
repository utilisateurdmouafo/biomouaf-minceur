-- Passage à biomouafsolution.com (demande de Dario, 15/12)
-- 1. Les 12 produits d'exemple quittent le catalogue : effacés s'ils n'ont jamais été commandés, sinon archivés.
delete from public.products p
where p.slug like 'exemple-%'
  and not exists (select 1 from public.order_items oi where oi.product_id = p.id);
update public.products set archived = true, active = false where slug like 'exemple-%';

-- 2. Deux gammes minceur renommées sans promesse de kilos (noms, descriptions et adresses).
update public.products set
  slug = 'gamme-minceur-ventre',
  name_fr = 'Gamme Minceur Anti Dos d''Âne',
  name_en = 'Slimming Range (Belly)',
  desc_fr = 'Gamme complète pour accompagner le travail sur le ventre, avec une alimentation équilibrée et de l''activité physique.',
  desc_en = 'A full range to support work on the belly, alongside a balanced diet and physical activity.'
where slug = 'gamme-minceur-10-kg-ventre';

update public.products set
  slug = 'gamme-minceur-bras-cuisses',
  name_fr = 'Gamme Minceur Bras & Cuisses',
  name_en = 'Slimming Range (Arms & Thighs)',
  desc_fr = 'Gamme complète pour accompagner l''affinement des bras et des cuisses, avec une alimentation équilibrée et de l''activité physique.',
  desc_en = 'A full range to support toning arms and thighs, alongside a balanced diet and physical activity.'
where slug = 'gamme-minceur-10-kg-bras-cuisses';
