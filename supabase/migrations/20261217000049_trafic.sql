-- 17/12 (Dario) : voir le trafic du site dans l'espace gérant (en ligne maintenant, visiteurs et
-- personnes connectées par jour, mois et an), sans charger le serveur Render.
-- Le navigateur du visiteur prévient directement Supabase (RPC ping_visite) : à l'ouverture d'une page,
-- puis une fois par minute tant que l'onglet est affiché. Une seule ligne par visiteur et par jour.
-- Les visites de l'équipe (tout rôle autre que client) sont notées mais pas comptées.

create table public.site_visits (
  day date not null,
  visitor_id uuid not null,
  user_id uuid references public.profiles(id) on delete set null,
  staff boolean not null default false,
  pages integer not null default 0,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (day, visitor_id)
);
create index site_visits_last_seen_idx on public.site_visits (last_seen);
alter table public.site_visits enable row level security;
-- Personne ne lit la table directement : seulement par les fonctions ci-dessous.
revoke all on public.site_visits from anon, authenticated;
grant all on public.site_visits to service_role;

-- Jour au Cameroun
create or replace function public.site_today() returns date
language sql stable as $$ select (now() at time zone 'Africa/Douala')::date $$;

-- Signal du visiteur. p_page = true à l'ouverture d'une page, false pour le « je suis toujours là ».
create or replace function public.ping_visite(p_visitor uuid, p_page boolean default true) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_role text := public.auth_role();
begin
  if p_visitor is null then return; end if;
  insert into public.site_visits as v (day, visitor_id, user_id, staff, pages)
  values (public.site_today(), p_visitor, auth.uid(), coalesce(v_role, 'client') <> 'client', case when p_page then 1 else 0 end)
  on conflict (day, visitor_id) do update
    set last_seen = now(),
        pages = least(v.pages + excluded.pages, 100000),
        user_id = coalesce(excluded.user_id, v.user_id),
        staff = v.staff or excluded.staff
    -- moins d'écritures : un « toujours là » rapproché est ignoré
    where excluded.pages > 0 or v.last_seen < now() - interval '20 seconds';
end $$;
revoke all on function public.ping_visite(uuid, boolean) from public;
grant execute on function public.ping_visite(uuid, boolean) to anon, authenticated, service_role;

-- En ligne maintenant : vu dans les 2 min 30 (le navigateur se signale chaque minute).
create or replace function public.trafic_en_ligne() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(public.auth_role(), '') <> 'gerant' then raise exception 'réservé au gérant' using errcode = '42501'; end if;
  return (
    select jsonb_build_object('online', count(*), 'online_connected', count(user_id))
    from public.site_visits
    where day >= public.site_today() - 1 and last_seen > now() - interval '150 seconds' and not staff
  );
end $$;
revoke all on function public.trafic_en_ligne() from public;
grant execute on function public.trafic_en_ligne() to authenticated, service_role;

-- Chiffres pour les graphiques : 30 derniers jours, 12 derniers mois, toutes les années.
-- visitors = personnes différentes (par appareil), connected = comptes connectés différents, pages = pages vues.
create or replace function public.trafic_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  d date := public.site_today();
  m date := date_trunc('month', public.site_today())::date;
begin
  if coalesce(public.auth_role(), '') <> 'gerant' then raise exception 'réservé au gérant' using errcode = '42501'; end if;
  return jsonb_build_object(
    'today', d,
    'days', (
      select coalesce(jsonb_agg(jsonb_build_object('k', g::date, 'visitors', coalesce(x.visitors, 0), 'connected', coalesce(x.connected, 0), 'pages', coalesce(x.pages, 0)) order by g), '[]'::jsonb)
      from generate_series(d - 29, d, interval '1 day') g
      left join (
        select day, count(*) visitors, count(distinct user_id) connected, sum(pages) pages
        from public.site_visits where day >= d - 29 and not staff group by day
      ) x on x.day = g::date
    ),
    'months', (
      select coalesce(jsonb_agg(jsonb_build_object('k', g::date, 'visitors', coalesce(x.visitors, 0), 'connected', coalesce(x.connected, 0), 'pages', coalesce(x.pages, 0)) order by g), '[]'::jsonb)
      from generate_series((m - interval '11 months')::date, m, interval '1 month') g
      left join (
        select date_trunc('month', day)::date mo, count(distinct visitor_id) visitors, count(distinct user_id) connected, sum(pages) pages
        from public.site_visits where day >= (m - interval '11 months')::date and not staff group by 1
      ) x on x.mo = g::date
    ),
    'years', (
      select coalesce(jsonb_agg(jsonb_build_object('k', y, 'visitors', visitors, 'connected', connected, 'pages', pages) order by y), '[]'::jsonb)
      from (
        select extract(year from day)::int y, count(distinct visitor_id) visitors, count(distinct user_id) connected, sum(pages) pages
        from public.site_visits where not staff group by 1
      ) t
    )
  );
end $$;
revoke all on function public.trafic_stats() from public;
grant execute on function public.trafic_stats() to authenticated, service_role;
