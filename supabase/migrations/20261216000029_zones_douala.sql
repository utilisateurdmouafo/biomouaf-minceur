-- 16/12 : livraison à Douala depuis la boutique de Bonamoussadi, sur le modèle de Yaoundé
-- (3 zones par distance : 1 000 / 1 500 / 2 000 FCFA, livreurs Biomouaf). Téléphone de la boutique : +237 673 79 12 34.
update public.boutiques set phone = '+237673791234' where city = 'Douala';

with b as (select id from public.boutiques where city = 'Douala' order by created_at limit 1),
z(name, fee, quarters) as (values
  ('Proche (autour de Bonamoussadi)', 1000, array['Bonamoussadi','Kotto','Makepe','Logpom','Bangue','Denver','Logbessou','Lendi','Beedi']),
  ('Centre', 1500, array['Akwa','Bonanjo','Bonapriso','Deïdo','Bali','Bépanda','Cité des Palmiers','New-Bell','Ndokoti','Akwa-Nord','Ndogbong','Logbaba']),
  ('Est, sud et Bonabéri', 2000, array['Bonabéri','Village','Japoma','Yassa','PK8','PK10','PK12','PK14','Nyalla','Bassa','Mboppi','Ndog-Passi'])
),
ins as (
  insert into public.delivery_zones (city, name, fee_fcfa, boutique_id, method)
  select 'Douala', z.name, z.fee, b.id, 'livreur' from z, b
  on conflict (city, name) do nothing
  returning id, name
)
insert into public.zone_quarters (zone_id, quarter)
select ins.id, unnest(z.quarters) from ins join z on z.name = ins.name
on conflict do nothing;

-- Douala n'est plus livrée par agence de voyage : on la retire de « Autres villes ».
delete from public.zone_quarters q using public.delivery_zones d
where q.zone_id = d.id and d.method = 'agence' and q.quarter = 'Douala';
