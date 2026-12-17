-- 17/12 (Dario) : alertes sur le téléphone, comme Uber Driver (Web Push), SEULEMENT pour
-- la commande payée (gérants + vendeur·se de la boutique) et la livraison confiée (livreur).

-- Abonnements « alertes sur ce téléphone » : chacun ne voit et ne gère que les siens.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%' and length(endpoint) < 1000),
  p256dh text not null check (length(p256dh) < 200),
  auth text not null check (length(auth) < 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
create policy push_own_select on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
create policy push_own_insert on public.push_subscriptions for insert to authenticated with check (user_id = auth.uid());
create policy push_own_delete on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;

-- Clés du serveur (clés d'envoi Web Push), créées par le serveur lui-même : lisibles par le seul service.
create table public.app_keys (
  name text primary key,
  value text not null,
  created_at timestamptz not null default now()
);
alter table public.app_keys enable row level security;
revoke all on public.app_keys from anon, authenticated;
grant all on public.app_keys to service_role;

-- Suivi de l'envoi sur le téléphone
alter table public.notifications add column if not exists push_status text, add column if not exists push_sent_at timestamptz;
