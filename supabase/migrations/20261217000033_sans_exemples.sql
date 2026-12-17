-- 17/12 : Dario demande de vider tous les exemples de construction.
-- Coupe les simulations (témoignages d'exemple, créneaux pris d'exemple, listes d'exemple dans les espaces vides).
-- L'interrupteur reste dans Réglages si on veut les revoir. Les produits, témoignages et réglages saisis à la main ne bougent pas.
alter table public.settings alter column show_example_testimonials set default false;
update public.settings set show_example_testimonials = false;
delete from public.testimonials where is_example;
