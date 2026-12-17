-- 17/12 10:10 : Dario corrige le numéro Orange Money de paiement (toutes les boutiques) : +237 692 63 84 74.
update public.boutiques set orange_money_number = '+237692638474'
 where orange_money_number in ('+237692634474', '+237642040221') or orange_money_number is null;
