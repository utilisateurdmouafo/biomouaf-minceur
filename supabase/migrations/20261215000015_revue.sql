-- Corrections de la revue finale (voir docs/journal-realisation.md)

-- C1 : l'adresse e-mail du profil n'est écrite que par le système (copie de auth.users)
create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role
      or new.boutique_id is distinct from old.boutique_id
      or new.phone is distinct from old.phone
      or new.email is distinct from old.email)
     and auth.uid() is not null
     and coalesce(current_setting('app.system_write', true), '') <> 'on'
     and coalesce(public.auth_role(), '') <> 'gerant' then
    raise exception 'seul le gérant peut changer un rôle';
  end if;
  if new.email is distinct from old.email and coalesce(current_setting('app.system_write', true), '') <> 'on' and auth.uid() is not null then
    raise exception 'seul le gérant peut changer un rôle';
  end if;
  return new;
end $$;

-- I1 : une invitation ne s'applique qu'à une adresse confirmée (Google confirme toujours l'adresse)
create or replace function public.apply_staff_invite(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare inv public.staff_invites;
begin
  select i.* into inv from public.staff_invites i join auth.users u on lower(u.email) = i.email
  where u.id = p_user and u.email_confirmed_at is not null;
  if inv.email is null then return; end if;
  perform set_config('app.system_write', 'on', true);
  update public.profiles set role = inv.role, boutique_id = inv.boutique_id where id = p_user and role = 'client';
  perform set_config('app.system_write', '', true);
end $$;
revoke execute on function public.apply_staff_invite(uuid) from public, anon, authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, phone, full_name, email)
  values (new.id,
          case when new.phone is null or new.phone = '' then null
               when left(new.phone, 1) = '+' then new.phone
               else '+' || new.phone end,
          left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
                        nullif(trim(new.raw_user_meta_data->>'name'), ''), ''), 120),
          lower(new.email))
  on conflict (id) do nothing;
  perform public.apply_staff_invite(new.id);
  return new;
end $$;

create or replace function public.sync_user_email() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('app.system_write', 'on', true);
  update public.profiles set email = lower(new.email) where id = new.id;
  perform set_config('app.system_write', '', true);
  perform public.apply_staff_invite(new.id);
  return new;
end $$;
drop trigger if exists on_auth_user_email on auth.users;
create trigger on_auth_user_email
  after update of email, email_confirmed_at on auth.users
  for each row when (new.email is distinct from old.email or new.email_confirmed_at is distinct from old.email_confirmed_at)
  execute function public.sync_user_email();

-- invite_staff : ne donne le rôle tout de suite qu'aux comptes dont l'adresse est confirmée
create or replace function public.invite_staff(p_email text, p_role text, p_boutique uuid)
returns void language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(p_email));
begin
  perform public.check_staff_role(p_role, p_boutique);
  if p_role = 'client' then raise exception 'rôle inconnu'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'adresse invalide'; end if;
  insert into public.staff_invites (email, role, boutique_id) values (e, p_role, p_boutique)
  on conflict (email) do update set role = excluded.role, boutique_id = excluded.boutique_id;
  update public.profiles p set role = p_role, boutique_id = p_boutique
  from auth.users u where u.id = p.id and lower(u.email) = e and u.email_confirmed_at is not null;
end $$;

-- I4 : un message du client notifie l'équipe qui le suit (diététicienne principale + diététiciens de ses rendez-vous)
create or replace function public.notify_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if new.sender_id <> new.client_id then
    perform public.notify(new.client_id, 'message', '{}'::jsonb);
  elsif new.dieteticien_id is not null then
    perform public.notify(new.dieteticien_id, 'message', jsonb_build_object('client_id', new.client_id));
  else
    for r in
      select id from public.profiles where role = 'dieteticienne_principale'
      union
      select a.dieteticien_id from public.appointments a where a.client_id = new.client_id
    loop
      perform public.notify(r.id, 'message', jsonb_build_object('client_id', new.client_id));
    end loop;
  end if;
  return new;
end $$;

-- M3 : un client n'écrit qu'à l'équipe (pas de destinataire choisi)
drop policy messages_write on public.messages;
create policy messages_write on public.messages for insert with check (
  sender_id = auth.uid() and (
    (client_id = auth.uid() and dieteticien_id is null)
    or (public.is_my_client(client_id) and public.auth_role() in ('dieteticien','dieteticienne_principale') and dieteticien_id = auth.uid())));

-- M2 : un bilan reste dans le dossier de son client
drop policy assessments_update on public.assessments;
create policy assessments_update on public.assessments for update
  using (dieteticien_id = auth.uid())
  with check (dieteticien_id = auth.uid() and public.is_my_client(client_id));
create or replace function public.lock_assessment_client() returns trigger language plpgsql as $$
begin
  if new.client_id is distinct from old.client_id then raise exception 'un bilan ne change pas de client' using errcode = '42501'; end if;
  return new;
end $$;
create trigger lock_assessment_client before update on public.assessments for each row execute function public.lock_assessment_client();

-- I6 : un code de transaction ne sert qu'une fois, toutes opérations confondues
create table public.payment_codes (
  code text primary key,
  order_id uuid references public.orders(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.payment_codes enable row level security;
revoke all on public.payment_codes from anon, authenticated;
insert into public.payment_codes (code, order_id) select payment_code, id from public.orders where payment_code is not null on conflict do nothing;
insert into public.payment_codes (code, appointment_id) select payment_code, id from public.appointments where payment_code is not null on conflict do nothing;

create or replace function public.claim_payment_code() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.payment_code is not distinct from old.payment_code then return new; end if;
  if tg_table_name = 'orders' then
    delete from public.payment_codes where order_id = new.id;
    if new.payment_code is not null then insert into public.payment_codes (code, order_id) values (new.payment_code, new.id); end if;
  else
    delete from public.payment_codes where appointment_id = new.id;
    if new.payment_code is not null then insert into public.payment_codes (code, appointment_id) values (new.payment_code, new.id); end if;
  end if;
  return new;
end $$;
create trigger claim_payment_code after insert or update of payment_code on public.orders for each row execute function public.claim_payment_code();
create trigger claim_payment_code after insert or update of payment_code on public.appointments for each row execute function public.claim_payment_code();

-- I8 : le numéro donné à la commande devient celui du profil s'il n'en a pas (WhatsApp, contact du diététicien)
create or replace function public.fill_profile_phone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.contact_phone is not null then
    perform set_config('app.system_write', 'on', true);
    update public.profiles set phone = new.contact_phone
    where id = new.client_id and phone is null
      and not exists (select 1 from public.profiles o where o.phone = new.contact_phone);
    perform set_config('app.system_write', '', true);
  end if;
  return new;
end $$;
create trigger fill_profile_phone after insert on public.orders for each row execute function public.fill_profile_phone();

-- I5 : une commande sur devis se remet en boutique (prête → remise)
create or replace function public.mark_ready_for_pickup(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v public.orders := public.lock_shop_order(p_order);
begin
  if v.mode not in ('retrait','devis') or v.status not in ('payee','preparation') then raise exception 'commande non prête'; end if;
  update public.orders set status = 'pret_a_retirer' where id = p_order;
end $$;

-- M5 : une boutique n'attribue que ses livreurs (ou ceux sans boutique)
create or replace function public.assign_livreur(p_order uuid, p_livreur uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v public.orders := public.lock_shop_order(p_order);
begin
  if v.status not in ('payee','preparation','attribuee') then raise exception 'la commande doit être payée'; end if;
  if v.mode <> 'livraison' or v.delivery_method <> 'livreur' then raise exception 'commande sans livraison par livreur'; end if;
  if not exists (select 1 from public.profiles where id = p_livreur and role = 'livreur' and available
                 and (boutique_id is null or boutique_id = v.boutique_id)) then
    raise exception 'livreur indisponible';
  end if;
  insert into public.deliveries (order_id, livreur_id) values (p_order, p_livreur)
  on conflict (order_id) do update set livreur_id = excluded.livreur_id, assigned_at = now(), status = 'attribuee', updated_at = now()
  where public.deliveries.status = 'attribuee';
  update public.orders set status = 'attribuee' where id = p_order;
end $$;

-- I7 : au plus 3 rendez-vous à venir par client
create or replace function public.limit_future_appointments() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('rdv:' || new.client_id::text));
  if (select count(*) from public.appointments where client_id = new.client_id and status = 'confirme' and starts_at > now()) >= 3 then
    raise exception 'trop de rendez-vous à venir';
  end if;
  return new;
end $$;
create trigger limit_future_appointments before insert on public.appointments for each row execute function public.limit_future_appointments();

-- M1 : « aujourd'hui » est la date de Douala, pas celle d'UTC
create or replace function public.add_weight(p_client uuid, p_kg numeric, p_date date) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_source text; v_today date := (now() at time zone public.app_tz())::date;
begin
  if p_client = auth.uid() then v_source := 'client';
  elsif public.is_my_client(p_client) and public.auth_role() <> 'gerant' then v_source := 'dieteticien';
  else raise exception 'client introuvable';
  end if;
  if p_date > v_today then raise exception 'date dans le futur'; end if;
  insert into public.weight_entries (client_id, measured_at, kg, source, created_by)
  values (p_client, coalesce(p_date, v_today), p_kg, v_source, auth.uid()) returning id into v_id;
  return v_id;
end $$;
