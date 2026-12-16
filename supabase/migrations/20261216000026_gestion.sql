-- Gestion par le gérant (16/12, retour de Dario : « impossible de gérer ça ») :
-- 1. la modération ajoute elle-même un témoignage reçu d'une cliente (WhatsApp, en boutique), avec son accord ;
-- 2. jours fermés (congés, jours fériés) : aucun créneau ces jours-là ;
-- 3. le gérant, qui reçoit les rendez-vous tant qu'aucune diététicienne n'a de compte, saisit aussi des plages.

alter table public.testimonials add column added_by_staff boolean not null default false;

drop policy testimonials_insert on public.testimonials;
create policy testimonials_insert on public.testimonials for insert to authenticated
  with check (
    (not is_example and not added_by_staff and client_id = auth.uid() and status = 'en_attente' and reviewed_by is null
      and public.testimonials_allowed(product_id) and public.has_bought(product_id))
    or (is_example and not added_by_staff and client_id = auth.uid() and status = 'en_attente' and public.is_moderator())
    or (added_by_staff and not is_example and client_id = auth.uid() and public.is_moderator()
      and status = 'valide' and reviewed_by = auth.uid() and public.testimonials_allowed(product_id))
  );

create table public.closed_days (
  day date primary key,
  reason text not null default '' check (length(reason) <= 80),
  created_at timestamptz not null default now()
);
alter table public.closed_days enable row level security;
create policy closed_days_read on public.closed_days for select using (true);
create policy closed_days_write on public.closed_days for all to authenticated
  using (public.auth_role() = 'gerant') with check (public.auth_role() = 'gerant');
grant select on public.closed_days to anon, authenticated;
grant insert, update, delete on public.closed_days to authenticated;
grant select, insert, update, delete on public.closed_days to service_role;

drop policy availability_write on public.availability;
create policy availability_write on public.availability for all
  using (dieteticien_id = auth.uid() and public.auth_role() in ('dieteticien','dieteticienne_principale','gerant'))
  with check (dieteticien_id = auth.uid() and public.auth_role() in ('dieteticien','dieteticienne_principale','gerant'));

create or replace function public.slot_starts(p_diet uuid, p_date date) returns setof timestamptz
language sql stable security definer set search_path = public as $$
  with s as (select * from public.settings),
  own as (
    select a.starts_at, a.ends_at from public.availability a, s
    where a.dieteticien_id = p_diet and (a.starts_at at time zone s.timezone)::date = p_date
  ),
  ranges as (
    select starts_at, ends_at from own
    union all
    select (p_date + s.consult_start) at time zone s.timezone, (p_date + s.consult_end) at time zone s.timezone
    from s where not exists (select 1 from own) and extract(isodow from p_date)::smallint = any (s.consult_days)
  )
  select distinct gs from ranges r, s,
    generate_series(r.starts_at, r.ends_at - make_interval(mins => s.slot_minutes), make_interval(mins => s.slot_minutes)) gs
  where not exists (select 1 from public.closed_days c where c.day = p_date)
  order by 1
$$;
revoke all on function public.slot_starts(uuid, date) from public;
