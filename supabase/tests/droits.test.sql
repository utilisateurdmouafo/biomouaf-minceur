begin;
select plan(4);

-- En ligne, Supabase ne donne plus de droits automatiques sur les nouvelles tables : chaque table doit avoir les siens.
select is((select array_agg(c.relname::text order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
    and not has_table_privilege('service_role', c.oid, 'select,insert,update,delete')), null,
  'le service (imports, envois WhatsApp) a accès à toutes les tables');
select is((select array_agg(c.relname::text order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
    and c.relname not in ('payment_codes', 'whatsapp_login_codes', 'app_keys', 'site_visits') -- tables internes, réservées au serveur
    and not has_table_privilege('authenticated', c.oid, 'select,insert,update,delete')), null,
  'un compte connecté passe par la RLS sur toutes les tables');
select is((select array_agg(c.relname::text order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity = false), null,
  'toutes les tables sont protégées par la RLS');
select is((select count(*)::int from pg_default_acl d, aclexplode(d.defaclacl) a
  where d.defaclrole = 'postgres'::regrole and d.defaclnamespace = 'public'::regnamespace and d.defaclobjtype = 'r'
    and a.grantee in ('anon'::regrole, 'authenticated'::regrole, 'service_role'::regrole)), 0,
  'en local comme en ligne, une nouvelle table n''a aucun droit tant qu''une migration ne les donne pas');

select * from finish();
rollback;
