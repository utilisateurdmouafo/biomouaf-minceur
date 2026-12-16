begin;
select plan(7);
-- une boutique sans diététicien(ne) : les rendez-vous vont à la diététicienne principale (ou au gérant)
insert into boutiques (id, name, city) values ('00000000-0000-0000-0000-0000000094b1', 'B cal', 'Yaoundé');
select isnt(boutique_dieteticien('00000000-0000-0000-0000-0000000094b1'), null, 'une boutique sans diététicien(ne) prend quand même des rendez-vous');
select ok(exists (select 1 from booking_boutiques() where id = '00000000-0000-0000-0000-0000000094b1'), 'elle est proposée à la réservation');

update settings set consult_days = '{1,2,3,4,5,6}', consult_start = '09:00', consult_end = '12:00', slot_minutes = 30, show_example_testimonials = false;
-- prochain lundi (heure du Cameroun), sans plage saisie : les horaires de la semaine donnent 6 créneaux
create temp table j as select d::date as lundi, (d::date + 6) as dimanche
  from generate_series((now() at time zone 'Africa/Douala')::date + 1, (now() at time zone 'Africa/Douala')::date + 8, interval '1 day') d
  where extract(isodow from d) = 1;
delete from availability where dieteticien_id = boutique_dieteticien('00000000-0000-0000-0000-0000000094b1')
  and (starts_at at time zone 'Africa/Douala')::date in (select lundi from j);
select is((select count(*)::int from get_free_slots('00000000-0000-0000-0000-0000000094b1', (select lundi from j)) where not taken), 6, 'lundi 9 h – 12 h : 6 créneaux libres');
select is((select count(*)::int from get_free_slots('00000000-0000-0000-0000-0000000094b1', (select dimanche from j))), 0, 'dimanche fermé');
select is((select free from get_month_slots('00000000-0000-0000-0000-0000000094b1', (select lundi from j)) where day = (select lundi from j)), 6, 'le calendrier du mois compte les créneaux libres du jour');

update settings set show_example_testimonials = true;
select ok((select count(*) from get_free_slots('00000000-0000-0000-0000-0000000094b1', (select lundi from j)) where taken) >= 0
  and (select count(*) filter (where taken) from generate_series(1, 60) i,
       lateral get_free_slots('00000000-0000-0000-0000-0000000094b1', (select lundi from j) + i)) > 0, 'avec les exemples, des créneaux apparaissent pris');
update settings set show_example_testimonials = false;
select is((select count(*) filter (where taken)::int from get_free_slots('00000000-0000-0000-0000-0000000094b1', (select lundi from j))), 0, 'sans les exemples, plus rien de pris');
select * from finish();
rollback;
