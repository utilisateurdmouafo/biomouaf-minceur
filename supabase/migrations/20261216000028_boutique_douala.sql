-- 16/12 : deuxième boutique à Douala (Bonamoussadi, à côté de l'hôtel St James), annoncée par Dario.
-- Mêmes numéros de téléphone et de paiement que la boutique d'Odza (modifiables dans « Lieux »).
insert into public.boutiques (name, city, address, phone, orange_money_number, mtn_money_number)
select 'Boutique Douala (Bonamoussadi)', 'Douala', 'Bonamoussadi, à côté de l''hôtel St James', b.phone, b.orange_money_number, b.mtn_money_number
from public.boutiques b
where b.city = 'Yaoundé'
  and not exists (select 1 from public.boutiques where city = 'Douala')
order by b.created_at
limit 1;

insert into public.pickup_points (city, name, address, boutique_id)
select 'Douala', 'Boutique Bonamoussadi', 'Bonamoussadi, à côté de l''hôtel St James', b.id
from public.boutiques b
where b.city = 'Douala'
  and not exists (select 1 from public.pickup_points where city = 'Douala');

-- Bandeau du haut : seulement s'il porte encore le texte d'origine.
update public.settings set
  announcement_fr = 'Livraison partout au Cameroun · Retrait à Yaoundé et Douala'
where announcement_fr = 'Livraison partout au Cameroun · Retrait à Yaoundé';
update public.settings set
  announcement_en = 'Delivery all over Cameroon · Pick-up in Yaoundé and Douala'
where announcement_en = 'Delivery all over Cameroon · Pick-up in Yaoundé';
