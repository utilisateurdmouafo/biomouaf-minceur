-- 17/12 : temps réel. Les nouvelles notifications et les nouveaux messages sont poussés aux écrans à la seconde
-- (Supabase Realtime). Les règles d'accès (RLS) s'appliquent : chacun ne reçoit que ce qu'il a le droit de lire.
-- La vérification toutes les 15 s reste en secours si le réseau coupe.
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
