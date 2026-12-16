-- Rendez-vous (16/12) : la prise de rendez-vous ne marchait pas en ligne, car aucun compte diététicien(ne) n'existe encore :
-- aucune boutique n'était proposée. Correctifs :
-- 1. qui reçoit les rendez-vous : le/la diététicien(ne) de la boutique, sinon la diététicienne principale, sinon le gérant ;
-- 2. sans plage saisie ce jour-là, les horaires de consultation de la semaine (Réglages) donnent les créneaux ;
-- 3. calendrier du mois : nombre de créneaux libres par jour ;
-- 4. jours/créneaux pris d'EXEMPLE (pour voir le rendu pendant la construction), coupés par l'interrupteur d'exemples.

alter table public.settings
  add column consult_days smallint[] not null default '{1,2,3,4,5,6}', -- jours ISO : 1 = lundi … 7 = dimanche
  add column consult_start time not null default '09:00',
  add column consult_end time not null default '17:00',
  add constraint settings_consult_hours check (consult_start < consult_end);

create or replace function public.boutique_dieteticien(p_boutique uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select id from public.profiles where boutique_id = p_boutique and role in ('dieteticien','dieteticienne_principale')
      order by (role = 'dieteticien') desc, created_at limit 1),
    (select id from public.profiles where role = 'dieteticienne_principale' order by created_at limit 1),
    (select id from public.profiles where role = 'gerant' order by created_at limit 1)
  )
$$;

-- Début de chaque créneau d'un jour (date locale) pour un(e) diététicien(ne)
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
  order by 1
$$;

-- Créneau pris pour l'exemple (déterministe, ~35 % des créneaux et 1 jour sur 6 complet), seulement si l'interrupteur est activé
create or replace function public.example_taken(p_slot timestamptz) returns boolean
language sql stable security definer set search_path = public as $$
  select s.show_example_testimonials and (
    abs(hashtext(((p_slot at time zone s.timezone)::date)::text)) % 6 = 0
    or abs(hashtext(p_slot::text)) % 100 < 35)
  from public.settings s
$$;

create or replace function public.get_free_slots(p_boutique uuid, p_date date)
returns table (starts_at timestamptz, taken boolean)
language sql stable security definer set search_path = public as $$
  with d as (select public.boutique_dieteticien(p_boutique) as id)
  select gs, gs <= now() + interval '1 hour' or public.example_taken(gs) or exists (
      select 1 from public.appointments ap where ap.dieteticien_id = d.id and ap.starts_at = gs and ap.status = 'confirme')
  from d, public.slot_starts(d.id, p_date) gs
  order by 1
$$;

-- Calendrier : pour chaque jour du mois, créneaux libres et total
create or replace function public.get_month_slots(p_boutique uuid, p_month date)
returns table (day date, free integer, total integer)
language sql stable security definer set search_path = public as $$
  select d::date, count(*) filter (where not f.taken)::int, count(f.starts_at)::int
  from generate_series(date_trunc('month', p_month), date_trunc('month', p_month) + interval '1 month - 1 day', interval '1 day') d
  left join lateral public.get_free_slots(p_boutique, d::date) f on true
  group by d order by d
$$;
grant execute on function public.get_month_slots(uuid, date) to anon, authenticated;
grant execute on function public.get_free_slots(uuid, date) to anon, authenticated;
revoke all on function public.slot_starts(uuid, date) from public;
revoke all on function public.example_taken(timestamptz) from public;

create or replace function public.book_appointment(
  p_boutique uuid, p_starts_at timestamptz, p_type text, p_mode text, p_visio_channel text,
  p_payment_choice text, p_operator text, p_payment_code text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_diet uuid := public.boutique_dieteticien(p_boutique);
  v_tz text := (select timezone from public.settings);
  v_code text := public.normalize_payment_code(p_payment_code);
  v_id uuid;
  v_price integer;
begin
  if auth.uid() is null then raise exception 'connexion requise'; end if;
  if v_diet is null then raise exception 'aucun diététicien dans cette boutique'; end if;
  if p_mode = 'visio' and (p_payment_choice <> 'mobile_money' or p_visio_channel is null) then
    raise exception 'paiement Mobile Money requis en visio';
  end if;
  if p_payment_choice = 'mobile_money' and (v_code is null or length(v_code) < 4 or p_operator not in ('orange','mtn')) then
    raise exception 'code de transaction invalide';
  end if;
  if p_starts_at <= now() + interval '1 hour' or public.example_taken(p_starts_at)
     or p_starts_at not in (select public.slot_starts(v_diet, (p_starts_at at time zone v_tz)::date)) then
    raise exception 'créneau indisponible';
  end if;
  select case p_type when 'bilan' then price_bilan_fcfa else price_suivi_fcfa end into v_price from public.settings;
  begin
    insert into public.appointments (client_id, dieteticien_id, boutique_id, type, mode, starts_at, visio_channel, price_fcfa,
                                     payment_choice, payment_operator, payment_code, payment_status)
    values (auth.uid(), v_diet, p_boutique, p_type, p_mode, p_starts_at, case when p_mode = 'visio' then p_visio_channel end, v_price,
            p_payment_choice, case when p_payment_choice = 'mobile_money' then p_operator end,
            case when p_payment_choice = 'mobile_money' then v_code end,
            case when p_payment_choice = 'mobile_money' then 'a_verifier' else 'sur_place' end)
    returning id into v_id;
  exception when unique_violation then
    if exists (select 1 from public.appointments where payment_code = v_code) then raise; end if;
    raise exception 'créneau indisponible';
  end;
  return v_id;
end $$;
