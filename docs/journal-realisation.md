# Journal de réalisation — plan : https://claude.ai/artifact/3vpHNacQo8Hv67TdYH95Zo
Conception : https://claude.ai/artifact/NQzKSfVEc12i4dmyPZd3zW

Pre-flight : tâches enchaînées par orders (4→5,6,9), profiles/requireRole (1,2→tout), notify (10→branché après coup sur 4–9). Pas de conflit trouvé.

- Task 1: Ruling: migrations nommées `20261215000001_schema.sql` etc. au lieu de `0001_schema.sql` — la CLI Supabase exige un horodatage — aucun coût.
- Task 1: Ruling: numéros Orange Money / MTN par boutique ajoutés dès la tâche 1 (colonnes de `boutiques`) — la tâche 4 en a besoin pour l'écran de paiement — aucun coût.
- Task 1: Ruling: le verrou « seul le gérant change un rôle » (prévu tâche 11) est posé dès la tâche 1 par un trigger — sinon un client pourrait se donner un rôle entre-temps — aucun coût.
- Task 1: complete (tests: supabase test db → PASS, 9/9)
