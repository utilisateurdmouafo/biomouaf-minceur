-- Nom et téléphone des clients, pour l'équipe qui les suit (diététiciens, boutique, gérant)
create or replace function public.staff_client_contacts(p_ids uuid[]) returns table (id uuid, full_name text, phone text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.phone from public.profiles p
  where p.id = any(p_ids) and (
    p.id = auth.uid()
    or public.auth_role() in ('gerant','dieteticienne_principale')
    or exists (select 1 from public.appointments a where a.client_id = p.id and (a.dieteticien_id = auth.uid()
               or (public.auth_role() = 'boutique' and a.boutique_id = public.auth_boutique())))
    or exists (select 1 from public.orders o where o.client_id = p.id and public.is_order_shop(o.boutique_id))
  )
$$;
revoke execute on function public.staff_client_contacts(uuid[]) from public, anon;
grant execute on function public.staff_client_contacts(uuid[]) to authenticated;

-- Boutiques où l'on peut prendre rendez-vous (celles qui ont un diététicien)
create or replace function public.booking_boutiques() returns table (id uuid, name text, city text, orange_money_number text, mtn_money_number text)
language sql stable security definer set search_path = public as $$
  select b.id, b.name, b.city, b.orange_money_number, b.mtn_money_number from public.boutiques b
  where public.boutique_dieteticien(b.id) is not null order by b.name
$$;
grant execute on function public.booking_boutiques() to anon, authenticated;
