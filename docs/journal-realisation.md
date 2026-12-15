# Journal de réalisation — plan : https://claude.ai/artifact/3vpHNacQo8Hv67TdYH95Zo
Conception : https://claude.ai/artifact/NQzKSfVEc12i4dmyPZd3zW

Pre-flight : tâches enchaînées par orders (4→5,6,9), profiles/requireRole (1,2→tout), notify (10→branché après coup sur 4–9). Pas de conflit trouvé.

- Task 1: Ruling: migrations nommées `20261215000001_schema.sql` etc. au lieu de `0001_schema.sql` — la CLI Supabase exige un horodatage — aucun coût.
- Task 1: Ruling: numéros Orange Money / MTN par boutique ajoutés dès la tâche 1 (colonnes de `boutiques`) — la tâche 4 en a besoin pour l'écran de paiement — aucun coût.
- Task 1: Ruling: le verrou « seul le gérant change un rôle » (prévu tâche 11) est posé dès la tâche 1 par un trigger — sinon un client pourrait se donner un rôle entre-temps — aucun coût.
- Task 1: complete (tests: supabase test db → PASS, 9/9)
- Task 2: Ruling: clients Supabase dans `src/lib/supabase/{server,browser}.ts` au lieu d'un seul `src/lib/supabase.ts` — le client serveur ne doit pas être importé dans le navigateur — aucun coût.
- Task 2: Ruling: détection de langue du navigateur désactivée — la conception veut le français par défaut, même sur un téléphone réglé en anglais — un visiteur anglophone clique sur « EN ».
- Task 2: Ruling: pages rendues à la demande (force-dynamic) — l'en-tête dépend de la session ; sinon il serait figé « non connecté » — un peu moins de cache ; à revoir à la tâche 12 si Lighthouse < 85.
- Task 2: Ruling: logo provisoire (feuille SVG) dans public/brand/logo.svg — le vrai logo n'est pas accessible d'ici — Dario fournit le fichier.
- Task 2: Ruling: connexion locale par numéros de test (code 123456) dans supabase/config.jsonc ; en production il faut un fournisseur SMS (Twilio, etc.) à configurer sur Supabase — coût SMS à la charge de Dario.
- Task 2: complete (tests: vitest 13/13 ; playwright socle 3/3 à 360 px)
- Task 3: Ruling: `formatFcfa` utilise des espaces insécables (« 12 500 FCFA » ne se coupe jamais) — même rendu que le plan — aucun coût.
- Task 3: Ruling: données de démo locales (supabase/seed.sql, public/demo/*) nommées « Produit démo » — le vrai catalogue vient de la tâche 11 (import) — jamais envoyées en production.
- Task 3: complete (tests: vitest 18/18 ; playwright 7/7 à 360 px)
