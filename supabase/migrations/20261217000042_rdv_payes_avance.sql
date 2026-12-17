-- 17/12 (Dario) : tous les rendez-vous (consultation et suivi) sont PAYÉS À L'AVANCE par Mobile Money.
-- Le créneau est réservé 2 h le temps de payer (« en attente de paiement »), puis libéré s'il n'est pas payé.
-- Frais de retrait Mobile Money ajoutés comme pour les commandes.
-- Absence : on rembourse la moitié ; la boutique / le diététicien marque « absente » puis « remboursé ».

alter table public.appointments drop constraint appointments_payment_status_check;
alter table public.appointments add constraint appointments_payment_status_check
  check (payment_status in ('sur_place','attente','a_verifier','payee','refuse'));
alter table public.appointments
  add column cashout_fee_fcfa integer not null default 0 check (cashout_fee_fcfa >= 0),
  add column attendance text check (attendance in ('venue','absente')),
  add column refund_fcfa integer check (refund_fcfa >= 0),
  add column refund_status text check (refund_status in ('a_rembourser','rembourse'));

-- Libère les créneaux non payés : 2 h après la réservation, ou 1 h avant l'heure du rendez-vous
create or replace function public.expire_unpaid_appointments() returns void
language sql security definer set search_path = public as $$
  update public.appointments set status = 'annule'
   where status = 'confirme' and payment_status = 'attente'
     and (created_at < now() - interval '2 hours' or starts_at < now() + interval '1 hour')
$$;
grant execute on function public.expire_unpaid_appointments() to anon, authenticated;
grant execute on function public.expire_unpaid_orders() to anon, authenticated;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('liberer-non-payes', '*/10 * * * *', 'select public.expire_unpaid_appointments(); select public.expire_unpaid_orders();');
  end if;
end $$;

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
  if p_mode = 'visio' and p_visio_channel is null then raise exception 'canal de visio requis'; end if;
  if v_code is not null and (length(v_code) < 4 or p_operator not in ('orange','mtn')) then
    raise exception 'code de transaction invalide';
  end if;
  perform public.expire_unpaid_appointments();
  if p_starts_at <= now() + interval '1 hour' or public.example_taken(p_starts_at)
     or p_starts_at not in (select public.slot_starts(v_diet, (p_starts_at at time zone v_tz)::date)) then
    raise exception 'créneau indisponible';
  end if;
  select case p_type when 'bilan' then price_bilan_fcfa else price_suivi_fcfa end into v_price from public.settings;
  begin
    insert into public.appointments (client_id, dieteticien_id, boutique_id, type, mode, starts_at, visio_channel, price_fcfa,
                                     cashout_fee_fcfa, payment_choice, payment_operator, payment_code, payment_status)
    values (auth.uid(), v_diet, p_boutique, p_type, p_mode, p_starts_at, case when p_mode = 'visio' then p_visio_channel end, v_price,
            public.cashout_fee(v_price), 'mobile_money', p_operator, v_code,
            case when v_code is null then 'attente' else 'a_verifier' end)
    returning id into v_id;
  exception when unique_violation then
    if v_code is not null and exists (select 1 from public.appointments where payment_code = v_code) then raise; end if;
    raise exception 'créneau indisponible';
  end;
  return v_id;
end $$;

-- La cliente envoie son code (première fois ou après un refus)
create or replace function public.pay_appointment(p_id uuid, p_operator text, p_payment_code text) returns void
language plpgsql security definer set search_path = public as $$
declare v_code text := public.normalize_payment_code(p_payment_code);
begin
  if p_operator not in ('orange','mtn') then raise exception 'opérateur inconnu'; end if;
  if v_code is null or length(v_code) < 4 then raise exception 'code de transaction invalide'; end if;
  update public.appointments set payment_operator = p_operator, payment_code = v_code, payment_status = 'a_verifier'
   where id = p_id and client_id = auth.uid() and status = 'confirme' and payment_status in ('attente','refuse');
  if not found then raise exception 'rendez-vous introuvable ou déjà payé'; end if;
end $$;
revoke execute on function public.pay_appointment from public, anon;
grant execute on function public.pay_appointment to authenticated;

-- Absence : la moitié est remboursée
create or replace function public.mark_appointment_absent(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a public.appointments;
begin
  select * into a from public.appointments where id = p_id for update;
  if a.id is null or not public.is_appointment_staff(a.dieteticien_id, a.boutique_id) then raise exception 'rendez-vous introuvable'; end if;
  if a.status <> 'confirme' or a.payment_status <> 'payee' then raise exception 'rendez-vous non payé'; end if;
  if a.starts_at > now() then raise exception 'le rendez-vous n''a pas encore eu lieu'; end if;
  update public.appointments set attendance = 'absente', refund_fcfa = a.price_fcfa / 2, refund_status = 'a_rembourser' where id = p_id;
  perform public.notify(a.client_id, 'rdv_absence', jsonb_build_object('appointment_id', a.id, 'starts_at', a.starts_at, 'refund', a.price_fcfa / 2));
end $$;

create or replace function public.mark_appointment_refunded(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a public.appointments;
begin
  select * into a from public.appointments where id = p_id for update;
  if a.id is null or not public.is_appointment_staff(a.dieteticien_id, a.boutique_id) then raise exception 'rendez-vous introuvable'; end if;
  if a.refund_status <> 'a_rembourser' then raise exception 'aucun remboursement en attente'; end if;
  update public.appointments set refund_status = 'rembourse' where id = p_id;
  perform public.notify(a.client_id, 'rdv_rembourse', jsonb_build_object('appointment_id', a.id, 'starts_at', a.starts_at, 'refund', a.refund_fcfa));
end $$;
revoke execute on function public.mark_appointment_absent, public.mark_appointment_refunded from public, anon;
grant execute on function public.mark_appointment_absent, public.mark_appointment_refunded to authenticated;

-- Le diététicien est prévenu quand le code arrive (plus à la réservation non payée) ; pas de notification « annulé » pour un créneau jamais payé
create or replace function public.notify_appointment() returns trigger
language plpgsql security definer set search_path = public as $$
declare p jsonb := jsonb_build_object('appointment_id', new.id, 'starts_at', new.starts_at, 'mode', new.mode);
begin
  if tg_op = 'INSERT' then
    if new.payment_status <> 'attente' then
      perform public.notify(new.client_id, 'rdv_confirme', p);
      perform public.notify(new.dieteticien_id, 'rdv_confirme', p);
    end if;
  elsif new.status = 'annule' and old.status <> 'annule' then
    if old.payment_status <> 'attente' then
      perform public.notify(new.client_id, 'rdv_annule', p);
      perform public.notify(new.dieteticien_id, 'rdv_annule', p);
    end if;
  elsif old.payment_status = 'attente' and new.payment_status = 'a_verifier' then
    perform public.notify(new.dieteticien_id, 'rdv_confirme', p);
  elsif new.payment_status is distinct from old.payment_status and new.payment_status in ('payee','refuse') then
    perform public.notify(new.client_id, 'rdv_paiement', p || jsonb_build_object('payment_status', new.payment_status));
  elsif new.visio_link is distinct from old.visio_link and new.visio_link is not null then
    perform public.notify(new.client_id, 'rdv_lien', p || jsonb_build_object('link', new.visio_link));
  end if;
  return new;
end $$;
