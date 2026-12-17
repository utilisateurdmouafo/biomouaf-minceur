-- Données de démonstration pour le développement local uniquement (jamais en production)
insert into boutiques (id, name, city, address, phone, orange_money_number, mtn_money_number) values
  ('00000000-0000-0000-0000-0000000000b1', 'Boutique Yaoundé (Odza)', 'Yaoundé', 'Odza, entrée Koweït, en face de l''hôtel Le Flamboyant', '+237674132043', '+237690000100', '+237670000100'),
  ('00000000-0000-0000-0000-0000000000b2', 'Boutique Douala', 'Douala', 'Adresse à fournir', '+237600000000', '+237690000200', '+237670000200');

insert into pickup_points (city, name, address, boutique_id) values
  ('Yaoundé', 'Boutique Odza', 'Odza, entrée Koweït', '00000000-0000-0000-0000-0000000000b1'),
  ('Douala', 'Boutique Douala', 'Adresse à fournir', '00000000-0000-0000-0000-0000000000b2'),
  ('Bafoussam', 'Point de retrait démo', 'Marché A', '00000000-0000-0000-0000-0000000000b1');

insert into products (id, slug, name_fr, name_en, desc_fr, desc_en, price_fcfa, position) values
  ('00000000-0000-0000-0000-0000000000f1', 'produit-demo-1', 'Produit démo 1', 'Demo product 1', 'Description de démonstration. À remplacer par le vrai produit.', 'Demo description. To be replaced with the real product.', 12500, 1),
  ('00000000-0000-0000-0000-0000000000f2', 'produit-demo-2', 'Produit démo 2', 'Demo product 2', 'Description de démonstration.', 'Demo description.', 8000, 2),
  ('00000000-0000-0000-0000-0000000000f3', 'produit-demo-3', 'Produit démo 3 au nom un peu plus long pour tester l''affichage', 'Demo product 3 with a longer name to test the layout', 'Description de démonstration.', 'Demo description.', 15000, 3),
  ('00000000-0000-0000-0000-0000000000f4', 'produit-demo-4', 'Produit démo 4', 'Demo product 4', 'Description de démonstration.', 'Demo description.', 5000, 4);

insert into product_images (product_id, url, position)
select p.id, '/demo/p' || n || '-' || k || '.webp', k
from (values ('00000000-0000-0000-0000-0000000000f1'::uuid, 1), ('00000000-0000-0000-0000-0000000000f2'::uuid, 2),
             ('00000000-0000-0000-0000-0000000000f3'::uuid, 3), ('00000000-0000-0000-0000-0000000000f4'::uuid, 4)) as p(id, n)
cross join generate_series(1, 3) as k;

insert into stock (product_id, boutique_id, qty)
select p.id, b.id, 50 from products p cross join boutiques b;

-- Zones de livraison de démonstration
insert into delivery_zones (id, city, name, fee_fcfa, boutique_id, method) values
  ('00000000-0000-0000-0000-0000000000e1', 'Yaoundé', 'Proche', 1000, '00000000-0000-0000-0000-0000000000b1', 'livreur'),
  ('00000000-0000-0000-0000-0000000000e2', 'Yaoundé', 'Moyenne', 1500, '00000000-0000-0000-0000-0000000000b1', 'livreur'),
  ('00000000-0000-0000-0000-0000000000e3', 'Douala', 'Proche', 1000, '00000000-0000-0000-0000-0000000000b2', 'livreur'),
  ('00000000-0000-0000-0000-0000000000e4', 'Bafoussam', 'Agence de voyage', 2500, '00000000-0000-0000-0000-0000000000b1', 'agence');
insert into zone_quarters (zone_id, quarter) values
  ('00000000-0000-0000-0000-0000000000e1', 'Odza'), ('00000000-0000-0000-0000-0000000000e1', 'Ekounou'),
  ('00000000-0000-0000-0000-0000000000e2', 'Bastos'), ('00000000-0000-0000-0000-0000000000e2', 'Mvan'),
  ('00000000-0000-0000-0000-0000000000e3', 'Akwa'), ('00000000-0000-0000-0000-0000000000e3', 'Bonapriso'),
  ('00000000-0000-0000-0000-0000000000e4', 'Tout Bafoussam');

-- Comptes de démonstration (connexion locale avec le code 123456)
insert into auth.users (id, instance_id, aud, role, phone, phone_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data,
                        email, confirmation_token, recovery_token, email_change_token_new, email_change, phone_change, phone_change_token, email_change_token_current, reauthentication_token)
select id::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', phone, now(), now(), now(),
       '{"provider":"phone","providers":["phone"]}', '{}', null, '', '', '', '', '', '', '', ''
from (values
  ('00000000-0000-0000-0000-0000000000d2', '237690000002'),  -- diététicien Yaoundé
  ('00000000-0000-0000-0000-0000000000a3', '237690000003'),  -- boutique Yaoundé
  ('00000000-0000-0000-0000-0000000000d4', '237690000004'),  -- livreur Yaoundé
  ('00000000-0000-0000-0000-0000000000a5', '237690000005'),  -- gérant
  ('00000000-0000-0000-0000-0000000000d1', '237690000001')   -- diététicienne principale
) as u(id, phone);

update profiles set role = 'dieteticien', boutique_id = '00000000-0000-0000-0000-0000000000b1', full_name = 'Diététicien Yaoundé' where id = '00000000-0000-0000-0000-0000000000d2';
update profiles set role = 'boutique', boutique_id = '00000000-0000-0000-0000-0000000000b1', full_name = 'Boutique Odza' where id = '00000000-0000-0000-0000-0000000000a3';
update profiles set role = 'livreur', boutique_id = '00000000-0000-0000-0000-0000000000b1', full_name = 'Livreur Yaoundé', available = true where id = '00000000-0000-0000-0000-0000000000d4';
update profiles set role = 'gerant', full_name = 'Gérant' where id = '00000000-0000-0000-0000-0000000000a5';
update profiles set role = 'dieteticienne_principale', full_name = 'Diététicienne principale' where id = '00000000-0000-0000-0000-0000000000d1';

-- Prix de démonstration et disponibilités du diététicien de Yaoundé (14 prochains jours, 9 h → 12 h)
update settings set price_bilan_fcfa = 5000, price_suivi_fcfa = 3000;
insert into availability (dieteticien_id, starts_at, ends_at)
select '00000000-0000-0000-0000-0000000000d2',
       ((current_date + d)::timestamp + time '09:00') at time zone 'Africa/Douala',
       ((current_date + d)::timestamp + time '12:00') at time zone 'Africa/Douala'
from generate_series(1, 14) d;

-- Produits de démonstration rangés dans l'espace Minceur
update products set category_id = (select id from categories where slug = 'minceur') where id::text like '00000000-0000-0000-0000-0000000000f%';

-- Tests locaux : pas d'exemples (témoignages, créneaux pris) sauf quand un test les active
update settings set show_example_testimonials = false;
-- frais de retrait Mobile Money coupés pour les tests existants (des tests dédiés les activent)
update settings set cashout_fee_mode = 'aucun';
