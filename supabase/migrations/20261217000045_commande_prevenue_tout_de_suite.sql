-- 17/12 (Dario) : une commande passée à Douala n'a prévenu personne. Elle attendait le paiement : par choix (0036),
-- la boutique n'était prévenue qu'à l'envoi du code. Désormais l'équipe (gérants + vendeur·se de la boutique) est
-- prévenue dès la commande, « en attente de paiement », puis de nouveau quand le code arrive.
create or replace function public.notify_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if tg_op = 'INSERT' then
    if new.status = 'attente_paiement' then
      for r in select id from public.profiles where (role = 'boutique' and boutique_id = new.boutique_id) or role = 'gerant' loop
        perform public.notify(r.id, 'commande_attente', jsonb_build_object('order_id', new.id, 'number', new.number)); -- montant pas encore calculé ici
      end loop;
    elsif new.status = 'paiement_a_verifier' then -- commandes créées directement payées (devis, anciens parcours)
      for r in select id from public.profiles where (role = 'boutique' and boutique_id = new.boutique_id) or role = 'gerant' loop
        perform public.notify(r.id, 'commande_nouvelle', jsonb_build_object('order_id', new.id, 'number', new.number, 'total', new.total_fcfa));
      end loop;
    end if;
  elsif new.status is distinct from old.status then
    if old.status = 'attente_paiement' and new.status = 'paiement_a_verifier' then
      for r in select id from public.profiles where (role = 'boutique' and boutique_id = new.boutique_id) or role = 'gerant' loop
        perform public.notify(r.id, 'commande_nouvelle', jsonb_build_object('order_id', new.id, 'number', new.number, 'total', new.total_fcfa));
      end loop;
    elsif not (old.status = 'attente_paiement' and new.status = 'annulee') then
      perform public.notify(new.client_id, 'commande_statut',
        jsonb_build_object('order_id', new.id, 'number', new.number, 'status', new.status, 'reason', new.payment_rejection_reason));
    end if;
    if new.status = 'livree' then
      for r in select id from public.profiles where (role = 'boutique' and boutique_id = new.boutique_id) or role = 'gerant' loop
        perform public.notify(r.id, 'commande_livree', jsonb_build_object('order_id', new.id, 'number', new.number));
      end loop;
    end if;
  end if;
  return new;
end $$;

