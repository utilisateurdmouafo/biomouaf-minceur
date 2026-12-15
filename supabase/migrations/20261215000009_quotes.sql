-- Tâche 9 : devis « programme personnalisé » (diététicienne principale) et « commande en gros » (gérant)

create table public.quote_requests (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  client_id uuid not null references public.profiles(id),
  kind text not null check (kind in ('programme','gros')),
  details text not null check (length(trim(details)) between 5 and 3000),
  status text not null default 'nouvelle' check (status in ('nouvelle','devis_envoye','acceptee','refusee')),
  created_at timestamptz not null default now()
);
create index on public.quote_requests (kind, status, created_at);

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.quote_requests(id) on delete cascade,
  amount_fcfa integer not null check (amount_fcfa > 0),
  content text not null default '',
  boutique_id uuid not null references public.boutiques(id),
  status text not null default 'envoye' check (status in ('envoye','accepte','refuse')),
  author_id uuid references public.profiles(id),
  order_id uuid references public.orders(id),
  created_at timestamptz not null default now()
);

alter table public.orders drop constraint orders_mode_check;
alter table public.orders add constraint orders_mode_check check (mode in ('livraison','retrait','devis'));
alter table public.orders add constraint orders_quote_fk foreign key (quote_id) references public.quotes(id);

-- Qui traite quelle demande : programme → diététicienne principale ; gros → gérant (le gérant voit tout)
create or replace function public.handles_quote_kind(p_kind text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.auth_role() = 'gerant' or (p_kind = 'programme' and public.auth_role() = 'dieteticienne_principale'), false)
$$;

create or replace function public.send_quote(p_request uuid, p_amount integer, p_content text, p_boutique uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare r public.quote_requests; v_id uuid;
begin
  select * into r from public.quote_requests where id = p_request for update;
  if r.id is null or not public.handles_quote_kind(r.kind) then raise exception 'demande introuvable'; end if;
  if r.status not in ('nouvelle','devis_envoye') then raise exception 'demande déjà traitée'; end if;
  insert into public.quotes (request_id, amount_fcfa, content, boutique_id, author_id)
  values (p_request, p_amount, coalesce(p_content, ''), p_boutique, auth.uid())
  on conflict (request_id) do update set amount_fcfa = excluded.amount_fcfa, content = excluded.content,
    boutique_id = excluded.boutique_id, author_id = excluded.author_id, created_at = now()
  where public.quotes.status = 'envoye'
  returning id into v_id;
  update public.quote_requests set status = 'devis_envoye' where id = p_request;
  return v_id;
end $$;

/** Le client accepte : une commande au montant du devis est créée, paiement à vérifier par la boutique. */
create or replace function public.accept_quote(p_quote uuid, p_operator text, p_payment_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare q public.quotes; r public.quote_requests; v_order uuid; v_code text := public.normalize_payment_code(p_payment_code);
begin
  select * into q from public.quotes where id = p_quote for update;
  select * into r from public.quote_requests where id = q.request_id;
  if q.id is null or r.client_id <> auth.uid() then raise exception 'devis introuvable'; end if;
  if q.status <> 'envoye' then raise exception 'devis déjà traité'; end if;
  if v_code is null or length(v_code) < 4 or p_operator not in ('orange','mtn') then raise exception 'code de transaction invalide'; end if;
  insert into public.orders (client_id, boutique_id, mode, contact_name, contact_phone, subtotal_fcfa, total_fcfa,
                             payment_operator, payment_code, quote_id)
  select auth.uid(), q.boutique_id, 'devis', p.full_name, p.phone, q.amount_fcfa, q.amount_fcfa, p_operator, v_code, q.id
  from public.profiles p where p.id = auth.uid()
  returning id into v_order;
  update public.quotes set status = 'accepte', order_id = v_order where id = p_quote;
  update public.quote_requests set status = 'acceptee' where id = r.id;
  return v_order;
end $$;

create or replace function public.refuse_quote(p_quote uuid) returns void
language plpgsql security definer set search_path = public as $$
declare q public.quotes;
begin
  select * into q from public.quotes where id = p_quote for update;
  if q.id is null or not exists (select 1 from public.quote_requests r where r.id = q.request_id and r.client_id = auth.uid()) then
    raise exception 'devis introuvable';
  end if;
  if q.status <> 'envoye' then raise exception 'devis déjà traité'; end if;
  update public.quotes set status = 'refuse' where id = p_quote;
  update public.quote_requests set status = 'refusee' where id = q.request_id;
end $$;

alter table public.quote_requests enable row level security;
alter table public.quotes enable row level security;
create policy qr_read on public.quote_requests for select using (client_id = auth.uid() or public.handles_quote_kind(kind));
create policy qr_insert on public.quote_requests for insert with check (client_id = auth.uid() and status = 'nouvelle');
create policy quotes_read on public.quotes for select using (
  exists (select 1 from public.quote_requests r where r.id = request_id and (r.client_id = auth.uid() or public.handles_quote_kind(r.kind))));
revoke update, delete on public.quote_requests from authenticated, anon;
revoke insert, update, delete on public.quotes from authenticated, anon;

do $$
declare f text;
begin
  foreach f in array array['send_quote(uuid,integer,text,uuid)','accept_quote(uuid,text,text)','refuse_quote(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
