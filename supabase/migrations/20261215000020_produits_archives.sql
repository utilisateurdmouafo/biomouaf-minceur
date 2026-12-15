-- Suppression d'un produit : un produit déjà commandé ne peut pas être effacé (l'historique des commandes y renvoie).
-- Il est alors archivé : caché du site et de l'admin, mais les anciennes commandes restent lisibles.
alter table public.products add column archived boolean not null default false;
alter table public.products add constraint products_archived_hidden check (not archived or not active);
