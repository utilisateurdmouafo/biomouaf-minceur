-- En ligne, Supabase ne donne plus automatiquement de droits sur les nouvelles tables (seules celles de la
-- migration 0002 en avaient). La RLS reste la vraie protection : ces droits ne font que laisser passer les
-- requêtes jusqu'à elle. Le service (clé secrète : imports, envois WhatsApp) a tous les droits.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
revoke all on public.payment_codes from authenticated; -- table interne, utilisée seulement par les fonctions
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Le local se comporte désormais comme en ligne : une nouvelle table n'a aucun droit tant qu'une migration ne les donne pas.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated, service_role;
