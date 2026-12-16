-- 16/12 : connexion par code WhatsApp SANS vérification d'entreprise Meta.
-- Meta réserve les modèles « Authentification » aux entreprises vérifiées. En attendant, le code demandé sur le site
-- est gardé ici quelques minutes ; dès que la cliente écrit au numéro WhatsApp de la boutique, le webhook lui répond
-- avec ce code (réponse libre, gratuite). Seul le serveur (service_role) lit cette table.
create table if not exists public.whatsapp_login_codes (
  phone text primary key,            -- chiffres seuls : 237694253717
  code text not null,
  expires_at timestamptz not null default now() + interval '10 minutes',
  created_at timestamptz not null default now()
);
alter table public.whatsapp_login_codes enable row level security;
revoke all on public.whatsapp_login_codes from anon, authenticated;
grant select, insert, update, delete on public.whatsapp_login_codes to service_role;
