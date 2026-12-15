-- Tâche 6 : actions du livreur

create or replace function public.lock_my_delivery(p_order uuid) returns public.deliveries
language plpgsql security definer set search_path = public as $$
declare d public.deliveries;
begin
  select * into d from public.deliveries where order_id = p_order and livreur_id = auth.uid() for update;
  if d.order_id is null then raise exception 'livraison introuvable'; end if;
  return d;
end $$;

create or replace function public.mark_en_route(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare d public.deliveries := public.lock_my_delivery(p_order);
begin
  if d.status <> 'attribuee' then raise exception 'livraison déjà en route ou terminée'; end if;
  update public.deliveries set status = 'en_route', updated_at = now() where order_id = p_order;
  update public.orders set status = 'en_route' where id = p_order;
end $$;

create or replace function public.mark_delivered(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare d public.deliveries := public.lock_my_delivery(p_order);
begin
  if d.status <> 'en_route' then raise exception 'la livraison doit être en route'; end if;
  update public.deliveries set status = 'livree', updated_at = now() where order_id = p_order;
  update public.orders set status = 'livree' where id = p_order;
end $$;

create or replace function public.set_available(p_available boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.auth_role() <> 'livreur' then raise exception 'réservé aux livreurs'; end if;
  update public.profiles set available = p_available where id = auth.uid();
end $$;

-- La boutique ne doit pas pouvoir réattribuer une livraison déjà en route
create or replace function public.assign_livreur(p_order uuid, p_livreur uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v public.orders := public.lock_shop_order(p_order);
begin
  if v.status not in ('payee','preparation','attribuee') then raise exception 'la commande doit être payée'; end if;
  if v.mode <> 'livraison' or v.delivery_method <> 'livreur' then raise exception 'commande sans livraison par livreur'; end if;
  if not exists (select 1 from public.profiles where id = p_livreur and role = 'livreur' and available) then
    raise exception 'livreur indisponible';
  end if;
  insert into public.deliveries (order_id, livreur_id) values (p_order, p_livreur)
  on conflict (order_id) do update set livreur_id = excluded.livreur_id, assigned_at = now(), status = 'attribuee', updated_at = now()
  where public.deliveries.status = 'attribuee';
  update public.orders set status = 'attribuee' where id = p_order;
end $$;

revoke execute on function public.mark_en_route(uuid), public.mark_delivered(uuid), public.set_available(boolean), public.lock_my_delivery(uuid) from public, anon;
grant execute on function public.mark_en_route(uuid), public.mark_delivered(uuid), public.set_available(boolean) to authenticated;
