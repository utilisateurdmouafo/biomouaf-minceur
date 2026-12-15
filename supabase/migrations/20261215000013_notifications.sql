-- Tâche 10 : notifications sur le site (+ envoi WhatsApp par l'appli quand WHATSAPP_TOKEN est posé).
-- Créées par des déclencheurs : aucune action ne peut oublier de notifier.

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  payload jsonb not null default '{}',
  read_at timestamptz,
  wa_status text check (wa_status in ('envoye','echec','sans_numero','ignore')),
  wa_sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_wa_idx on public.notifications (created_at) where wa_status is null;
alter table public.notifications enable row level security;
revoke insert, update, delete on public.notifications from authenticated, anon;
create policy notifications_own on public.notifications for select to authenticated using (user_id = auth.uid());

create or replace function public.notify(p_user uuid, p_kind text, p_payload jsonb) returns void
language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, payload)
  select p_user, p_kind, coalesce(p_payload, '{}') where p_user is not null and p_user is distinct from auth.uid();
$$;
revoke execute on function public.notify(uuid, text, jsonb) from public, anon, authenticated;

create or replace function public.unread_notifications_count() returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.notifications where user_id = auth.uid() and read_at is null;
$$;

create or replace function public.mark_notifications_read(p_ids uuid[] default null) returns void
language sql security definer set search_path = public as $$
  update public.notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and (p_ids is null or id = any(p_ids));
$$;
grant execute on function public.unread_notifications_count(), public.mark_notifications_read(uuid[]) to authenticated;

-- Commandes
create or replace function public.notify_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if tg_op = 'INSERT' then
    for r in select id from public.profiles where role = 'boutique' and boutique_id = new.boutique_id loop
      perform public.notify(r.id, 'commande_nouvelle', jsonb_build_object('order_id', new.id, 'number', new.number, 'total', new.total_fcfa));
    end loop;
  elsif new.status is distinct from old.status then
    perform public.notify(new.client_id, 'commande_statut',
      jsonb_build_object('order_id', new.id, 'number', new.number, 'status', new.status, 'reason', new.payment_rejection_reason));
  end if;
  return new;
end $$;
create trigger notify_order after insert or update of status on public.orders
  for each row execute function public.notify_order();

-- Livraisons
create or replace function public.notify_delivery() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.livreur_id is distinct from old.livreur_id then
    perform public.notify(new.livreur_id, 'livraison_attribuee',
      jsonb_build_object('order_id', new.order_id, 'number', (select number from public.orders where id = new.order_id)));
  end if;
  return new;
end $$;
create trigger notify_delivery after insert or update of livreur_id on public.deliveries
  for each row execute function public.notify_delivery();

-- Rendez-vous
create or replace function public.notify_appointment() returns trigger
language plpgsql security definer set search_path = public as $$
declare p jsonb := jsonb_build_object('appointment_id', new.id, 'starts_at', new.starts_at, 'mode', new.mode);
begin
  if tg_op = 'INSERT' then
    perform public.notify(new.client_id, 'rdv_confirme', p);
    perform public.notify(new.dieteticien_id, 'rdv_confirme', p);
  elsif new.status = 'annule' and old.status <> 'annule' then
    perform public.notify(new.client_id, 'rdv_annule', p);
    perform public.notify(new.dieteticien_id, 'rdv_annule', p);
  elsif new.payment_status is distinct from old.payment_status and new.payment_status in ('payee','refuse') then
    perform public.notify(new.client_id, 'rdv_paiement', p || jsonb_build_object('payment_status', new.payment_status));
  elsif new.visio_link is distinct from old.visio_link and new.visio_link is not null then
    perform public.notify(new.client_id, 'rdv_lien', p || jsonb_build_object('link', new.visio_link));
  end if;
  return new;
end $$;
create trigger notify_appointment after insert or update on public.appointments
  for each row execute function public.notify_appointment();

-- Rappel la veille (lancé chaque soir par pg_cron)
create or replace function public.queue_appointment_reminders() returns integer
language plpgsql security definer set search_path = public as $$
declare a record; n integer := 0;
begin
  for a in
    select * from public.appointments
    where status = 'confirme' and reminder_sent_at is null
      and (starts_at at time zone public.app_tz())::date = (now() at time zone public.app_tz())::date + 1
    for update skip locked
  loop
    insert into public.notifications (user_id, kind, payload) values
      (a.client_id, 'rdv_rappel', jsonb_build_object('appointment_id', a.id, 'starts_at', a.starts_at, 'mode', a.mode)),
      (a.dieteticien_id, 'rdv_rappel', jsonb_build_object('appointment_id', a.id, 'starts_at', a.starts_at, 'mode', a.mode));
    update public.appointments set reminder_sent_at = now() where id = a.id;
    n := n + 2;
  end loop;
  return n;
end $$;
revoke execute on function public.queue_appointment_reminders() from public, anon, authenticated;

-- Devis
create or replace function public.notify_quote() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notify((select client_id from public.quote_requests where id = new.request_id), 'devis_recu',
    jsonb_build_object('quote_id', new.id, 'amount', new.amount_fcfa));
  return new;
end $$;
create trigger notify_quote after insert on public.quotes for each row execute function public.notify_quote();

-- Messages : le destinataire est l'autre personne de la conversation
create or replace function public.notify_message() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.sender_id = new.client_id then
    perform public.notify(new.dieteticien_id, 'message', jsonb_build_object('client_id', new.client_id));
  else
    perform public.notify(new.client_id, 'message', '{}'::jsonb);
  end if;
  return new;
end $$;
create trigger notify_message after insert on public.messages for each row execute function public.notify_message();

-- Planification : chaque jour à 18 h, heure de Douala (17 h UTC)
create extension if not exists pg_cron;
select cron.schedule('rappels-rendez-vous', '0 17 * * *', 'select public.queue_appointment_reminders()');
