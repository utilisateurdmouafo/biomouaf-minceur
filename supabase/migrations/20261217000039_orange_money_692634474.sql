-- 17/12 : Dario change le numéro Orange Money de paiement (toutes les boutiques) : +237 692 63 44 74.
update public.boutiques set orange_money_number = '+237692634474'
 where orange_money_number = '+237642040221' or orange_money_number is null;
