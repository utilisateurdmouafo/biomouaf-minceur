-- Tâche 7 : rendez-vous (bilan ou suivi, en boutique ou en visio)

-- Réglages de l'entreprise (fuseau horaire, durée des créneaux, prix des prestations)
create table public.settings (
  id boolean primary key default true check (id),
  timezone text not null default 'Africa/Douala',
  slot_minutes integer not null default 30 check (slot_minutes between 10 and 180),
  price_bilan_fcfa integer not null default 0 check (price_bilan_fcfa >= 0),
  price_suivi_fcfa integer not null default 0 check (price_suivi_fcfa >= 0)
);
insert into public.settings default values;
alter table public.settings enable row level security;
create policy settings_read on public.settings for select using (true);
create policy settings_write on public.settings for update using (public.auth_role() = 'gerant');
grant select on public.settings to anon, authenticated;

create or replace function public.app_tz() returns text language sql stable as $$ select timezone from public.settings $$;

create table public.availability (
  id uuid primary key default gen_random_uuid(),
  dieteticien_id uuid not null references public.profiles(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  check (ends_at > starts_at)
);
create index on public.availability (dieteticien_id, starts_at);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id),
  dieteticien_id uuid not null references public.profiles(id),
  boutique_id uuid not null references public.boutiques(id),
  type text not null check (type in ('bilan','suivi')),
  mode text not null check (mode in ('boutique','visio')),
  starts_at timestamptz not null,
  status text not null default 'confirme' check (status in ('confirme','annule')),
  visio_channel text check (visio_channel in ('whatsapp','meet')),
  visio_link text,
  price_fcfa integer not null default 0,
  payment_choice text not null check (payment_choice in ('sur_place','mobile_money')),
  payment_operator text check (payment_operator in ('orange','mtn')),
  payment_code text,
  payment_status text not null check (payment_status in ('sur_place','a_verifier','payee','refuse')),
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  check (mode = 'boutique' or (visio_channel is not null and payment_choice = 'mobile_money'))
);
-- Un créneau réservé n'est plus disponible : un seul rendez-vous confirmé par diététicien et par heure
create unique index appointments_slot_key on public.appointments (dieteticien_id, starts_at) where status = 'confirme';
create unique index appointments_payment_code_key on public.appointments (payment_code) where payment_code is not null;
create index on public.appointments (client_id, starts_at);
create index on public.appointments (boutique_id, starts_at);

-- Diététicien d'une boutique (un par boutique)
create or replace function public.boutique_dieteticien(p_boutique uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.profiles where boutique_id = p_boutique and role in ('dieteticien','dieteticienne_principale')
  order by (role = 'dieteticien') desc, created_at limit 1
$$;

/** Créneaux d'une journée pour la boutique, avec « taken » vrai pour ceux déjà pris ou passés. */
create or replace function public.get_free_slots(p_boutique uuid, p_date date)
returns table (starts_at timestamptz, taken boolean)
language sql stable security definer set search_path = public as $$
  with s as (select slot_minutes, timezone from public.settings),
  d as (select public.boutique_dieteticien(p_boutique) as id),
  slots as (
    select distinct gs as starts_at
    from public.availability a, d, s,
         generate_series(a.starts_at, a.ends_at - make_interval(mins => s.slot_minutes), make_interval(mins => s.slot_minutes)) gs
    where a.dieteticien_id = d.id
      and (gs at time zone s.timezone)::date = p_date
  )
  select slots.starts_at,
         slots.starts_at <= now() or exists (
           select 1 from public.appointments ap, d
           where ap.dieteticien_id = d.id and ap.starts_at = slots.starts_at and ap.status = 'confirme')
  from slots order by 1
$$;

create or replace function public.book_appointment(
  p_boutique uuid, p_starts_at timestamptz, p_type text, p_mode text, p_visio_channel text,
  p_payment_choice text, p_operator text, p_payment_code text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_diet uuid := public.boutique_dieteticien(p_boutique);
  v_slot integer := (select slot_minutes from public.settings);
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
  if p_starts_at <= now() or not exists (
       select 1 from public.availability a where a.dieteticien_id = v_diet
         and p_starts_at >= a.starts_at and p_starts_at + make_interval(mins => v_slot) <= a.ends_at
         and extract(epoch from p_starts_at - a.starts_at)::int % (v_slot * 60) = 0) then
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

create or replace function public.is_appointment_staff(p_diet uuid, p_boutique uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    auth.uid() = p_diet
    or public.auth_role() in ('gerant','dieteticienne_principale')
    or (public.auth_role() = 'boutique' and public.auth_boutique() = p_boutique), false)
$$;

/** Annulation : le client jusqu'à la veille ; le diététicien, la principale ou le gérant à tout moment. */
create or replace function public.cancel_appointment(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a public.appointments;
begin
  select * into a from public.appointments where id = p_id for update;
  if a.id is null then raise exception 'rendez-vous introuvable'; end if;
  if a.status <> 'confirme' then raise exception 'rendez-vous déjà annulé'; end if;
  if a.client_id = auth.uid() then
    if (a.starts_at at time zone public.app_tz())::date <= (now() at time zone public.app_tz())::date then
      raise exception 'annulation possible jusqu''à la veille';
    end if;
  elsif not public.is_appointment_staff(a.dieteticien_id, a.boutique_id) or public.auth_role() = 'boutique' then
    raise exception 'rendez-vous introuvable';
  end if;
  update public.appointments set status = 'annule' where id = p_id;
end $$;

create or replace function public.validate_appointment_payment(p_id uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
declare a public.appointments;
begin
  select * into a from public.appointments where id = p_id for update;
  if a.id is null or not (public.is_order_shop(a.boutique_id)) then raise exception 'action réservée à la boutique'; end if;
  if a.payment_status <> 'a_verifier' then raise exception 'aucun paiement à vérifier'; end if;
  update public.appointments set payment_status = case when p_ok then 'payee' else 'refuse' end where id = p_id;
end $$;

-- Le diététicien envoie le lien de visio (WhatsApp ou Google Meet)
create or replace function public.set_visio_link(p_id uuid, p_link text) returns void
language plpgsql security definer set search_path = public as $$
declare a public.appointments;
begin
  select * into a from public.appointments where id = p_id;
  if a.id is null or not (auth.uid() = a.dieteticien_id or public.auth_role() in ('gerant','dieteticienne_principale')) then
    raise exception 'rendez-vous introuvable';
  end if;
  update public.appointments set visio_link = nullif(trim(p_link), '') where id = p_id;
end $$;

-- Accès
alter table public.availability enable row level security;
alter table public.appointments enable row level security;

create policy availability_read on public.availability for select
  using (dieteticien_id = auth.uid() or public.auth_role() in ('gerant','dieteticienne_principale'));
create policy availability_write on public.availability for all
  using (dieteticien_id = auth.uid() and public.auth_role() in ('dieteticien','dieteticienne_principale'))
  with check (dieteticien_id = auth.uid() and public.auth_role() in ('dieteticien','dieteticienne_principale'));

create policy appointments_read on public.appointments for select
  using (client_id = auth.uid() or public.is_appointment_staff(dieteticien_id, boutique_id));
revoke insert, update, delete on public.appointments from authenticated, anon;

do $$
declare f text;
begin
  foreach f in array array['get_free_slots(uuid,date)','book_appointment(uuid,timestamptz,text,text,text,text,text,text)',
    'cancel_appointment(uuid)','validate_appointment_payment(uuid,boolean)','set_visio_link(uuid,text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
-- Les visiteurs non connectés voient aussi les créneaux libres
grant execute on function public.get_free_slots(uuid, date) to anon;
