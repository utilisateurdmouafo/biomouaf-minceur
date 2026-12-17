-- Alertes : le gérant est prévenu de chaque nouvelle commande (en plus de la boutique),
-- et la boutique + le gérant sont prévenus quand le livreur a livré.

create or replace function public.notify_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if tg_op = 'INSERT' then
    for r in select id from public.profiles
             where (role = 'boutique' and boutique_id = new.boutique_id) or role = 'gerant' loop
      perform public.notify(r.id, 'commande_nouvelle', jsonb_build_object('order_id', new.id, 'number', new.number, 'total', new.total_fcfa));
    end loop;
  elsif new.status is distinct from old.status then
    perform public.notify(new.client_id, 'commande_statut',
      jsonb_build_object('order_id', new.id, 'number', new.number, 'status', new.status, 'reason', new.payment_rejection_reason));
    if new.status = 'livree' then
      for r in select id from public.profiles
               where (role = 'boutique' and boutique_id = new.boutique_id) or role = 'gerant' loop
        perform public.notify(r.id, 'commande_livree', jsonb_build_object('order_id', new.id, 'number', new.number));
      end loop;
    end if;
  end if;
  return new;
end $$;
