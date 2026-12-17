begin;
select plan(10);

-- Un visiteur anonyme ouvre deux pages puis reste en ligne
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select lives_ok($$select ping_visite('11111111-1111-1111-1111-111111111111', true)$$, 'un visiteur anonyme se signale');
select lives_ok($$select ping_visite('11111111-1111-1111-1111-111111111111', true)$$, 'deuxième page');
select lives_ok($$select ping_visite('11111111-1111-1111-1111-111111111111', false)$$, 'toujours là');
select throws_ok($$select * from site_visits$$, '42501', null, 'la table des visites est fermée au public');
select throws_ok($$select trafic_stats()$$, '42501', null, 'les chiffres sont réservés au gérant (anonyme)');

-- Le gérant (seed a5) visite : noté mais pas compté
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a5","role":"authenticated"}';
select lives_ok($$select ping_visite('22222222-2222-2222-2222-222222222222', true)$$, 'le gérant se signale');

reset role;
select is((select pages from site_visits where visitor_id = '11111111-1111-1111-1111-111111111111'), 2, 'deux pages vues, le « toujours là » ne compte pas comme page');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a5","role":"authenticated"}';
select is((trafic_en_ligne()->>'online')::int, 1, 'en ligne maintenant : le visiteur, pas l''équipe');
select is((trafic_stats()->'days'->29->>'visitors')::int, 1, 'un visiteur aujourd''hui');
select is(jsonb_array_length(trafic_stats()->'months'), 12, '12 mois dans le graphique');

select * from finish();
rollback;
