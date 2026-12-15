-- Tâche 8 : courbe de poids, bilans, messages avec le diététicien

-- Le client est-il suivi par l'utilisateur connecté ?
create or replace function public.is_my_client(p_client uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    public.auth_role() in ('dieteticienne_principale','gerant')
    or (public.auth_role() = 'dieteticien' and exists (
      select 1 from public.appointments a where a.client_id = p_client
        and (a.dieteticien_id = auth.uid() or a.boutique_id = public.auth_boutique()))),
    false)
$$;

create table public.weight_entries (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  measured_at date not null default current_date,
  kg numeric(5,1) not null check (kg between 20 and 300),
  source text not null check (source in ('client','dieteticien')),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index on public.weight_entries (client_id, measured_at);

create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  dieteticien_id uuid not null references public.profiles(id),
  notes text not null check (length(trim(notes)) > 0),
  created_at timestamptz not null default now()
);
create index on public.assessments (client_id, created_at desc);

-- Une conversation par client avec l'équipe diététique
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  dieteticien_id uuid references public.profiles(id),
  sender_id uuid not null references public.profiles(id),
  body text not null check (length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index on public.messages (client_id, created_at);

create or replace function public.add_weight(p_client uuid, p_kg numeric, p_date date) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_source text;
begin
  if p_client = auth.uid() then v_source := 'client';
  elsif public.is_my_client(p_client) and public.auth_role() <> 'gerant' then v_source := 'dieteticien';
  else raise exception 'client introuvable';
  end if;
  if p_date > current_date then raise exception 'date dans le futur'; end if;
  insert into public.weight_entries (client_id, measured_at, kg, source, created_by)
  values (p_client, coalesce(p_date, current_date), p_kg, v_source, auth.uid()) returning id into v_id;
  return v_id;
end $$;

alter table public.weight_entries enable row level security;
alter table public.assessments enable row level security;
alter table public.messages enable row level security;

create policy weight_read on public.weight_entries for select using (client_id = auth.uid() or public.is_my_client(client_id));
create policy weight_delete on public.weight_entries for delete using (created_by = auth.uid());
revoke insert, update on public.weight_entries from authenticated, anon;

create policy assessments_read on public.assessments for select using (client_id = auth.uid() or public.is_my_client(client_id));
create policy assessments_write on public.assessments for insert
  with check (dieteticien_id = auth.uid() and public.auth_role() in ('dieteticien','dieteticienne_principale') and public.is_my_client(client_id));
create policy assessments_update on public.assessments for update using (dieteticien_id = auth.uid());

create policy messages_read on public.messages for select using (client_id = auth.uid() or (public.is_my_client(client_id) and public.auth_role() <> 'gerant'));
create policy messages_write on public.messages for insert with check (
  sender_id = auth.uid() and (
    client_id = auth.uid()
    or (public.is_my_client(client_id) and public.auth_role() in ('dieteticien','dieteticienne_principale') and dieteticien_id = auth.uid())));
-- Marquer comme lu : par le destinataire seulement
create or replace function public.mark_messages_read(p_client uuid) returns void
language sql security definer set search_path = public as $$
  update public.messages set read_at = now()
  where client_id = p_client and read_at is null and sender_id <> auth.uid()
    and (p_client = auth.uid() or public.is_my_client(p_client))
$$;
revoke update, delete on public.messages from authenticated, anon;

revoke execute on function public.add_weight(uuid, numeric, date), public.mark_messages_read(uuid) from public, anon;
grant execute on function public.add_weight(uuid, numeric, date), public.mark_messages_read(uuid) to authenticated;

-- Contacts clients : un diététicien voit aussi ceux qu'il suit
create or replace function public.staff_client_contacts(p_ids uuid[]) returns table (id uuid, full_name text, phone text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.phone from public.profiles p
  where p.id = any(p_ids) and (
    p.id = auth.uid()
    or public.is_my_client(p.id)
    or exists (select 1 from public.appointments a where a.client_id = p.id and (a.dieteticien_id = auth.uid()
               or (public.auth_role() = 'boutique' and a.boutique_id = public.auth_boutique())))
    or exists (select 1 from public.orders o where o.client_id = p.id and public.is_order_shop(o.boutique_id))
  )
$$;

-- Clients suivis par l'utilisateur, pour la liste « Clients » du diététicien
create or replace function public.my_clients() returns table (id uuid, full_name text, phone text, last_appointment timestamptz, unread integer)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.phone,
         (select max(starts_at) from public.appointments a where a.client_id = p.id),
         (select count(*)::int from public.messages m where m.client_id = p.id and m.sender_id = p.id and m.read_at is null)
  from public.profiles p
  where p.role = 'client' and public.auth_role() in ('dieteticien','dieteticienne_principale','gerant') and public.is_my_client(p.id)
    and exists (select 1 from public.appointments a where a.client_id = p.id)
  order by 4 desc nulls last
$$;
revoke execute on function public.my_clients() from public, anon;
grant execute on function public.my_clients() to authenticated;
