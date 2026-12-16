-- Exemples de témoignages pour voir le rendu pendant la construction du site (16/12) : jamais validés.
-- Un exemple ne peut pas être validé ; visible par la modération, et par tous quand l'interrupteur de Réglages est activé (voir plus bas) ;
-- il utilise des illustrations neutres du site (pas de photo de personne) et se supprime en un clic.
alter table public.testimonials add column is_example boolean not null default false;
alter table public.testimonials drop constraint testimonials_check;
alter table public.testimonials add constraint testimonials_photos_check check (
  (is_example and before_path like '/demo/%' and after_path like '/demo/%')
  or (not is_example and before_path like client_id::text || '/%' and after_path like client_id::text || '/%')
);
alter table public.testimonials add constraint testimonials_example_never_public check (not (is_example and status <> 'en_attente'));

-- La modération crée des exemples ; une cliente ne peut pas en créer.
drop policy testimonials_insert on public.testimonials;
create policy testimonials_insert on public.testimonials for insert to authenticated
  with check (
    (not is_example and client_id = auth.uid() and status = 'en_attente' and reviewed_by is null
      and public.testimonials_allowed(product_id) and public.has_bought(product_id))
    or (is_example and client_id = auth.uid() and status = 'en_attente' and public.is_moderator())
  );

-- 16/12 : site encore en construction, Dario veut voir les exemples sur les fiches. Un interrupteur dans Réglages
-- (activé pour l'instant) les montre à tous, chaque carte portant « EXEMPLE – démonstration ». Éteint : plus personne
-- en dehors de la modération ne les voit. Ils ne comptent jamais dans l'indicateur « N témoignages ».
alter table public.settings add column show_example_testimonials boolean not null default true;

drop policy testimonials_read on public.testimonials;
create policy testimonials_read on public.testimonials for select
  using (
    status = 'valide' or client_id = auth.uid() or public.is_moderator()
    or (is_example and (select s.show_example_testimonials from public.settings s))
  );
