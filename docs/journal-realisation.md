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
- Task 4: Ruling: tables `delivery_zones`/`zone_quarters` créées dès la tâche 4 (prévues tâche 11) — le panier en a besoin pour calculer les frais ; l'écran de gestion reste en tâche 11 — aucun coût.
- Task 4: Ruling: la zone porte la boutique qui la sert (au lieu de « Littoral → Douala, sinon Yaoundé ») et son mode (livreur ou agence) — même résultat, modifiable par le gérant comme le veut le plan — aucun coût.
- Task 4: Ruling: statuts ajoutés `paiement_refuse` (le client renvoie un code) et `expediee` (envoi par agence) ; table `order_events` pour l'historique visible par le client — la conception veut le suivi de chaque étape et l'envoi par agence — aucun coût.
- Task 4: Ruling: le client peut annuler tant que le paiement n'est pas validé (stock rendu) — conception : « annuler seulement avant de payer » ; ici « avant validation » car la boutique n'a encore rien préparé — si Dario veut interdire l'annulation dès la saisie du code, retirer le bouton.
- Task 4: Ruling: test de commandes simultanées fait avec deux vraies connexions (tests/integration, `npm run test:integration`) en plus de pgTAP — pgTAP ne peut pas ouvrir deux transactions — aucun coût.
- Task 4: complete (tests: supabase test db 21/21 ; vitest 18/18 ; intégration 1/1 ; playwright 9/9)
- Task 5: Ruling: hébergement Render au lieu de Vercel (choix de Dario, 15/12) — `render.yaml` déployé depuis la branche `realisation` pendant les phases — aucun coût.
- Task 5: Ruling: actions boutique en fonctions SQL (`validate_payment`, `assign_livreur`…) plutôt qu'en mises à jour directes — la base vérifie la boutique et le statut — aucun coût. Ajout de `mark_preparing` et `mark_shipped` (agence).
- Task 5: Ruling: un livreur peut être rattaché à une boutique (`profiles.boutique_id`) ; sans boutique, il est visible de toutes — Douala et Yaoundé ont des équipes distinctes — aucun coût.
- Task 5: complete (tests: supabase test db 33/33 ; vitest 19/19 ; playwright 13/13)
- Task 6: Ruling: une livraison déjà « en route » ne peut plus être réattribuée par la boutique — évite qu'un colis change de livreur en chemin — la boutique appelle le livreur si besoin.
- Task 6: complete (tests: supabase test db 43/43 ; playwright 15/15)
- Infra: Ruling: Supabase gratuit gardé (choix de Dario) + réveil quotidien par GitHub Actions (`.github/workflows/supabase-reveil.yml`) ; GitHub ne lance les tâches planifiées que depuis la branche par défaut, donc actif une fois `realisation` fusionnée dans `main` — pendant les essais, l'activité suffit.
- Infra: Ruling: Render en offre gratuite pendant les essais (le site s'endort après 15 min, ~1 min au réveil) ; offre « starter » (~7 $/mois) recommandée à la mise en ligne, sinon le premier visiteur attend — à décider par Dario en tâche 12.
- Task 7: Ruling: créneaux de 30 min et prix du bilan/suivi dans une table `settings` (modifiable par le gérant, tâche 11) ; prix de démo 5 000 / 3 000 FCFA — prix réels « à confirmer par Dario » — aucun coût.
- Task 7: Ruling: paiement du rendez-vous suivi par `payment_status` (sur place / à vérifier / payé / refusé), validé par la boutique dans « Rendez-vous » — la conception : paiement validé par la boutique — aucun coût.
- Task 7: Ruling: seules les boutiques qui ont un diététicien sont proposées à la réservation — sinon aucun créneau — aucun coût.
- Task 7: Ruling: fuseau Africa/Douala fixé (+01:00, pas d'heure d'été) dans `settings` et `brand.timezone` — aucun coût.
- Task 7: complete (tests: supabase test db 56/56 ; intégration 2/2 ; vitest 20/20 ; playwright 18/18)
- Task 8: Ruling: une seule conversation par client avec l'équipe diététique (son diététicien de boutique et la principale) au lieu d'un fil par diététicien — plus simple pour le client — aucun coût.
- Task 8: Ruling: « ses clients » = clients ayant au moins un rendez-vous avec ce diététicien ou dans sa boutique (fonction `is_my_client`) — aucun coût.
- Task 8: Ruling: le gérant voit les courbes mais n'écrit ni pesée ni message (données de santé) — à ouvrir si Dario le souhaite.
- Task 8: Bug trouvé : un `useEffect` renvoyant le résultat de `scrollIntoView` (une promesse dans Chrome récent) plantait la page ; corrigé.
- Task 8: complete (tests: supabase test db 67/67 ; vitest 20/20 ; playwright 20/20)

## Tâche 9 : devis (programme personnalisé, achat en gros)
- Ruling : une commande issue d'un devis accepté a le mode 'devis' et part directement en « paiement à vérifier » : le client paie le montant du devis sans repasser par le panier. Coût si faux : ajouter un passage par le panier plus tard.
- Ruling : les demandes « programme » vont à la diététicienne principale, les demandes « gros » au gérant. Coût si faux : changer handles_quote_kind().
- Ruling : le devis choisit la boutique qui encaisse (ses numéros Orange/MTN sont montrés au client). Coût si faux : un champ en moins dans le formulaire de réponse.
- Tests : pgTAP 77/77, unitaires 20/20, intégration 2/2, e2e 21/21, eslint propre.
Task 9: complete

## Logo et connexion Google (demandes de Dario du 15/12)
- Logo fourni intégré : fond blanc rendu transparent, signature en bas à gauche retirée, en-tête (webp 256), favicon.ico, icônes PWA 192/512, apple-icon.
- Ruling : couleurs prises du logo mais assombries juste assez pour un texte blanc lisible (vert #467a0c, vert foncé #2f540a, orange #c4501a) — l'orange vif du logo (#f86c24) n'atteint que 2,9:1 de contraste. Coût si faux : changer 3 valeurs dans brand.ts.
- Connexion Google en un clic (Supabase OAuth, retour sur /api/auth/callback). Le nom Google remplit le profil (migration 0010).
- Ruling : le formulaire par numéro n'est affiché que si NEXT_PUBLIC_PHONE_LOGIN=1 (local et tests) ; en ligne il est caché tant qu'aucun envoi de code n'est branché. Coût si faux : une variable à poser sur Render.
- Ruling : un client Google n'a pas de téléphone dans son profil ; il le donne à la commande (champ déjà obligatoire). Coût si faux : demander le numéro après la première connexion.
- Tests : pgTAP 80/80, e2e 23/23, unitaires 20/20, eslint propre.

## Équipe et compte gérant de Dario (15/12)
- Table staff_invites (adresse Google → rôle, boutique). À la première connexion Google la personne reçoit le rôle ; un compte déjà inscrit change de rôle tout de suite. Écran /pro/gerant/equipe : ajouter, retirer une invitation, changer le rôle d'un membre. /pro/gerant renvoie vers Équipe en attendant le tableau de bord.
- Ruling : l'adresse gérant de départ (choisie par Dario) est posée par la migration 0012, pas dans le code. Coût si faux : la changer dans l'écran Équipe, ou dans cette migration pour un autre site (DUPLIQUER.md).
- Ruling : impossible de retirer le dernier gérant (sinon plus personne ne peut administrer). Coût si faux : aucun.
- Ruling : le test e2e Équipe a été écrit après l'écran (passé du premier coup) ; le comportement est couvert d'abord par pgTAP (equipe.test.sql vu en échec puis vert). 
- Tests : pgTAP 91/91, e2e 25/25, unitaires 20/20, eslint propre.

## Tâche 10 : notifications
- Ruling : les notifications sont créées par des déclencheurs SQL (commandes, livraisons, rendez-vous, devis, messages) plutôt que par un notify() TypeScript appelé dans chaque action : aucune action ne peut oublier de notifier, et c'est atomique. notify(user, kind, payload) existe côté SQL. Coût si faux : aucun pour le site.
- Ruling : l'envoi WhatsApp passe par /api/notifications/whatsapp (secret CRON_SECRET), qui envoie un modèle Meta approuvé à un seul paramètre texte (WHATSAPP_TEMPLATE, défaut « notification »). Sans WHATSAPP_TOKEN les lignes sont marquées « ignore ». La planification (pg_cron + pg_net toutes les 5 min) sera posée quand le compte Meta existera. Coût si faux : un appel planifié à ajouter.
- Ruling : on ne notifie pas l'auteur de l'action (le client qui commande, le diététicien qui écrit). 
- Ruling : messages ajoutés aux déclencheurs (non listés au plan) — un message sans notification serait manqué. 
- Rappel la veille : pg_cron chaque jour à 17 h UTC (18 h Douala), une seule fois par rendez-vous (reminder_sent_at).
- Tests : pgTAP 104/104, unitaires 25/25, intégration 2/2, e2e 27/27, eslint propre.
Task 10: complete

## Pages légales (demande Google pour publier l'écran de connexion)
- /confidentialite et /conditions, FR/EN, textes dans messages/*.json, coordonnées tirées de brand.ts. Liens dans le pied de page.
- Ruling : textes rédigés d'après le fonctionnement réel du site, droit camerounais ; à relire par Dario (pas un avis juridique).

## Tâche 11 (partie 1) : administration du gérant
- Écrans /pro/gerant/produits (+ fiche), /lieux (boutiques avec numéros Orange/MTN, points de retrait), /zones (zones + quartiers séparés par des virgules), /reglages (prix bilan/suivi, durée de créneau). /pro/gerant ouvre Produits.
- Photos : bucket Storage public « produits », écriture gérant ; chaque photo est préparée côté serveur (sharp) en carré 1200 × 1200 WebP sur fond blanc ; sources < 800 px ou floues signalées au gérant.
- Ruling : pas de détourage automatique (fond remplacé seulement autour de la photo, « contain » sur blanc) — un détourage fiable demande un service payant. Coût si faux : photos à fond non uni tant que Dario ne fournit pas de photos sur fond clair.
- Ruling : un nouveau produit est créé caché ; le gérant le rend visible après les photos. Coût si faux : une case à cocher.
- Ruling : limite d'envoi des actions serveur portée à 12 Mo pour les photos du téléphone.
- Tests : pgTAP 113/113, unitaires 28/28, e2e 34/34, eslint propre.

## Tâche 11 (partie 2) : import du catalogue
- scripts/import-products.ts (npx tsx) : CSV (; ou ,) + dossier de photos → produits créés ou mis à jour par slug, photos remplacées et préparées en 1200 × 1200 WebP, photos-a-refaire.txt. Modèle : docs/modele-produits.csv.
- Ruling : le contenu ne peut pas être repris automatiquement de la page Facebook (inaccessible depuis l'environnement de travail) ; Dario fournit le tableau et les photos, ou saisit les produits dans l'écran Produits. Coût si faux : aucun, le script est prêt.
- Tests : unitaires 31/31, intégration 3/3.
Task 11: complete

## Tâche 12 (partie 1) : finitions
- Visite de toutes les pages (publiques + chaque rôle) en FR et EN, à 360 px et 1280 px : pas de débordement, pas d'erreur JS, pas de clé de traduction affichée (tests/e2e/tour.spec.ts, projet desktop-1280).
- Lighthouse mobile (local) : accueil, boutique, fiche produit → performance 97, accessibilité 96 à 100, bonnes pratiques 100, SEO 100. Contraste du texte secondaire relevé (opacité 60/50 % → 70 %).
- DUPLIQUER.md écrit.
- Ruling : domaine biomouafminceur.com et passage de Render au plan payant non faits : ils dépendent d'un achat par Dario. Coût si faux : aucun, à faire à la mise en ligne définitive.
- Tests : e2e 58/58 (34 mobile + 24 visite ordinateur/mobile), unitaires 31/31.

## Revue finale (relecteur indépendant, modèle opus) et corrections
- Final: fixed C1 (un client pouvait écrire profiles.email puis recevoir un rôle invité) — revue.test.sql « un client ne change pas son adresse de profil » RED→GREEN.
- Final: fixed I1 (rôle invité appliqué à une adresse non confirmée) — « adresse non confirmée : pas de rôle » RED→GREEN ; le rôle s'applique à la confirmation (Google confirme toujours).
- Final: fixed I2 (redirection ouverte « /\evil.com » après connexion) — tests/unit/redirect.test.ts ; écrit avec le correctif du retour Render, pas vu en échec séparément.
- Final: fixed I3 (traitement d'image avant contrôle du rôle) — assertGerant() au début de chaque action d'administration + limite de pixels sharp. Ruling : pas de test automatique (appel direct d'une action serveur non simulé) ; couvert par lecture. Coût si faux : charge serveur.
- Final: fixed I4 (messages du client sans notification à l'équipe) — RED→GREEN.
- Final: fixed I5 (commande sur devis bloquée à « payée ») — prête puis remise en boutique, RED→GREEN. Ruling : une commande sur devis se remet en boutique ; une livraison se convient par téléphone. Coût si faux : ajouter la livraison aux devis.
- Final: fixed I6 (un code Mobile Money utilisable pour une commande et un rendez-vous) — table payment_codes commune, RED→GREEN.
- Final: fixed I7 (un compte pouvait bloquer tout l'agenda) — au plus 3 rendez-vous à venir par client, RED→GREEN.
- Final: fixed I8 (WhatsApp impossible pour les clients Google) — le numéro de la commande remplit le profil s'il est vide, RED→GREEN.
- Final: fixed M1 (pesée refusée entre minuit et 1 h), M2 (bilan déplaçable vers un autre client), M3 (client qui notifie n'importe qui), M5 (livreur d'une autre boutique) — re-gradés en sécurité/données, corrigés avec tests. M1 : test vert, l'échec n'est reproductible qu'entre 0 h et 1 h à Douala.
- Final: minor (deferred): M4 deux gérants qui se retirent mutuellement au même instant.
- Final: minor (deferred): M6 l'envoi WhatsApp peut doubler si deux appels se chevauchent (planification pas encore posée).
- Final: minor (deferred): M7 la liste des fichiers du dossier photos est lisible par tous (photos déjà publiques).
- Final: minor (deferred): M8 pas de rappel pour un rendez-vous du lendemain pris après 18 h.
- Final: Ruling (déclinés par le relecteur) : désactiver le fournisseur e-mail dans Supabase en ligne (seul Google sert) — à faire par Dario ; pg_cron en ligne : migration 0013 passée avec succès en CI.
- Tests : pgTAP 127/127, unitaires 35/35, intégration 3/3, e2e 58/58, eslint propre.

## Nouveau logo « BiO MOUAF SOLUTION » (15/12, 19 h 33)
- Remplace l'ancien partout (en-tête, favicon, icônes PWA). Fond noir de la capture retiré, cercle détouré.
- Ruling : couleurs du logo, orange assombri pour le texte blanc (#b85500, 4,8:1) ; nom du site inchangé en attendant la réponse de Dario. Coût si faux : 3 valeurs dans brand.ts.
- Nom du site : « Biomouaf Solution » partout (brand.ts). Domaine prévu biomouafminceur.com inchangé (adresse technique, à décider avec Dario).

## Espaces de la boutique (demande de Dario, 15/12)
- Migration 0017 : table categories (5 espaces) + products.category_id ; pgTAP espaces 7/7 (vu en échec puis vert).
- /boutique?espace=…, onglets, cartes d'espaces sur l'accueil, écran /pro/gerant/espaces, choix de l'espace dans la fiche produit, colonne « espace » à l'import.
- Ruling: les cartes d'espaces et les onglets défilent horizontalement sur mobile (marqués data-scroll-x pour le test de débordement) — 5 cartes lisibles sur 360 px — si mal reçu, passer en grille de 3.
- Ruling: l'import accepte des adresses https comme photos (pour reprendre les images Facebook) ; ce chemin n'a pas de test automatique, il est vérifié par l'import réel — coût : une erreur de téléchargement apparaîtrait seulement dans le rapport d'import.
- Ruling: le test d'intégration de l'import a été étendu avec le code, sans le voir échouer d'abord (le test unitaire, lui, a échoué avant).
- Tests : unitaires 36/36, intégration 3/3, pgTAP 134/134, e2e 60/60.

## Échecs de mise en ligne (15/12)
- GitHub « Importer le catalogue » : en ligne, Supabase ne donne plus de droits automatiques sur les nouvelles tables (service_role refusé sur categories). Migration 0018 : droits explicites sur toutes les tables + le local ne donne plus de droits par défaut (pgTAP droits 4/4, vu en échec). Import désormais à la main seulement.
- Render : vérification de santé sur / (page avec base, lente au réveil) remplacée par /api/sante ; photos servies telles quelles (images.unoptimized, l'AVIF saturait le serveur 512 Mo : 502 observés) ; buildFilter pour ne pas redéployer sur docs/tests/données.
- Ruling: images non optimisées par Next — les photos sont déjà en WebP 1200 px — coût : un peu plus de données sur mobile ; à revoir avec des vignettes à l'import.
- Ruling: hook pre-push local (.githooks) : lint, tests, pgTAP, build avant chaque envoi.

## Fluidité inspirée de shop.tecdaut.be (15/12)
- Observé : navigation sans rechargement, cartes qui se soulèvent au survol (0,15 s), confirmation « toast » à l'ajout au panier, transitions 0,2 s.
- Fait : changement d'espace instantané dans /boutique (filtre côté navigateur + adresse mise à jour), toast « Ajouté au panier », cartes qui se soulèvent, appui tactile, fondu d'apparition des pages, animations coupées si l'appareil demande moins de mouvement. e2e fluidite 2/2 (le test « instantané » vu en échec).
- Ruling: pas de réveil permanent du serveur Render gratuit — les 750 h gratuites par mois sont partagées avec les autres services de Dario — coût : premier chargement lent après 15 min sans visite, jusqu'au passage en offre payante.
- Produits exemples : slug « exemple-… », badge « Exemple » dans l'admin, import via data/catalogue/exemples.csv (photos Unsplash, sources dans SOURCES-exemples.md).

## Fluidité sur tout le site (15/12, demande de Dario)
- Chaque page apparaît en douceur à chaque navigation (PageFade, clé = chemin), plus seulement au premier chargement.
- Tous les boutons s'enfoncent légèrement au toucher (dans l'utilitaire btn), champs et cartes avec transitions douces, cartes-liens du compte et de l'espace pro avec card-lift.
- L'admin confirme chaque enregistrement par la bulle « Enregistré ».
- Ruling: changer seulement ?espace= ne recrée pas la page (clé = chemin sans requête) — garde le filtre instantané de la boutique — si faux, la boutique clignoterait à chaque espace.
- Tests e2e 68/68 en mobile 360 px et ordinateur 1280 px.

## Domaine biomouafsolution.com via Cloudflare (15/12, solution 1 choisie par Dario)
- cloudflare/worker.js relaie tout vers Render, www → sans www (301), réécrit les redirections Render vers le domaine, garde cookies et formulaires. cloudflare/wrangler.toml pour un déploiement en ligne de commande.
- Le site reconnaît le domaine via l'en-tête x-public-host, seulement s'il est dans PUBLIC_HOSTS (render.yaml). Formulaires (server actions) autorisés depuis ces domaines.
- Ruling: SITE_URL reste onrender pendant la transition, le domaine public passe avant s'il est autorisé — les deux adresses marchent tant que le DNS se propage — si faux, la connexion Google depuis onrender renverrait sur onrender (comportement actuel).
- Ruling: pas de blocage de l'adresse onrender — le relais en a besoin — à revoir avec un secret partagé si on veut forcer le domaine.
- Installé 15/12 depuis le Chrome de Dario : Worker biomouaf-relais (code de cloudflare/worker.js avec valeurs par défaut, sans variables), domaines biomouafsolution.com et www. Supabase : redirections https://biomouafsolution.com/api/auth/callback et https://biomouafsolution.com/** (la première seule ne suffisait pas à cause de ?next=). Testé : connexion Google, enregistrement admin, 8 pages en 360 px.
- Pages légales : domaine affiché = biomouafsolution.com.

## Design pages pro et client (15/12, demande de Dario, méthode web-review)
- Onglets pro (ProNav) : soulignement de l'onglet actif, fondu + flèche quand ça défile, onglet actif ramené en vue, déconnexion en fin de barre.
- Produits (ProductsManager) : bouton « + Ajouter un produit » qui ouvre un panneau (dialog), recherche sans accents, filtre par espace, pastille Visible/Caché, prix, stock (somme des boutiques), espace, nom sur 2 lignes max.
- Cartes : marges intérieures partout (AdminForm, details, équipe, notifications) + contrôle automatique expectCardsPadded dans la visite des pages (cartes photo marquées data-flush).
- En-tête : logo seul sous 420 px, rien ne passe à la ligne. Champs min-h-10, libellés text-sm.
- Disponibilités et courbe de poids : champs en 2 colonnes, bouton pleine largeur. Paiements à vérifier : texte au lieu de « — ».
- Ruling: les jours du rendez-vous et les onglets restent en défilement horizontal (coupés au bord, signalés par le fondu) — demandé par Dario pour les onglets — si faux, passer à 2 lignes.
- Captures avant/après : /mnt/project-files/captures-design/ (tests/e2e/captures.spec.ts, CAPTURES=dossier).

## Photos produits (15/12, signalé par Dario)
- Cause : photos de téléphone > 10 Mo → Next coupe le corps à 10 Mo (middlewareClientMaxBodySize) → « Unexpected end of form » et page en erreur.
- Correctif : réduction dans le navigateur (2000 px, JPEG 0,88, src/lib/shrinkPhoto.ts), envoi une photo à la fois avec progression, erreurs lisibles au lieu de la page cassée. Test e2e photos.spec.ts (2 photos 4032×3024 > 10 Mo).
- Ruling: accept="image/*" pour laisser le téléphone proposer l'appareil photo ; un format illisible (HEIC sur Android) part tel quel et le serveur répond « image illisible » — si faux, ajouter une conversion HEIC.

## Connexion par numéro via WhatsApp (15/12, demande de Dario)
- /api/auth/whatsapp-code : « Send SMS hook » HTTP de Supabase (gratuit sur le plan Free), signature Standard Webhooks (SEND_SMS_HOOK_SECRET), envoi du modèle Meta « Authentification » code_connexion (code dans le texte + bouton Copier). Erreurs renvoyées à Supabase au format {error:{http_code,message}}.
- Textes de connexion : « numéro WhatsApp », « code reçu sur WhatsApp ». NEXT_PUBLIC_PHONE_LOGIN reste "0" en ligne tant que Meta n'est pas prêt.
- Prix Meta vérifié 15/12 : Cameroun, authentification 0,004 $ par code (~2,5 FCFA), carte au rate card du 1/10/2026 (source whautomate.com, rate card Meta).
- Ruling: le hook pointe sur https://biomouafsolution.com/api/auth/whatsapp-code — le site est forcément réveillé quand quelqu'un demande un code depuis la page de connexion — si faux (Supabase timeout 5 s), passer en Edge Function Supabase.
- 15/12 : photos choisies dès le panneau « Nouveau produit » (création puis envoi des photos une par une via sendPhotos.ts, puis ouverture de la fiche). Test e2e photos.spec.ts.

## Promo et Nouveau (15/12, demande de Dario)
- Migration 0019 : products.is_new, promo_percent (0 à 90), sale_price_fcfa calculé par la base (arrondi aux 50 FCFA) ; place_order enregistre le prix réduit.
- Admin : cases Nouveau / Promo + % avec aperçu, à la création et dans la fiche ; liste avec prix barré et pastilles.
- Boutique : pastilles « -X % » et « Nouveau » sur la photo, prix barré ; le panier affiche le prix actuel même s'il a été rempli avant la promo.
- Ruling: arrondi aux 50 FCFA (monnaie sans petites pièces) — si faux, changer la colonne générée.

## Supprimer un produit (15/12, demande de Dario)
- Migration 0020 : products.archived (un produit archivé est forcément masqué).
- Fiche produit admin : bouton « Supprimer ce produit » avec confirmation en deux temps.
- Jamais commandé : suppression définitive (photos du stockage comprises). Déjà commandé : retiré du site et de l'admin, l'historique des commandes reste intact.
- Ruling: archiver au lieu d'effacer quand le produit figure dans une commande — sinon les commandes passées perdraient leur ligne ; si faux, il faudrait une page « produits archivés » pour les restaurer.

## Passage complet à biomouafsolution.com (15/12, liste de Dario)
- Migration 0021 : produits d'exemple effacés (archivés s'ils avaient été commandés) ; 2 gammes minceur renommées sans « 10 kg » (noms, descriptions FR/EN, adresses gamme-minceur-ventre et gamme-minceur-bras-cuisses), produits.csv aligné ; exemples.csv retiré du choix de l'import.
- Middleware : 301 vers SITE_URL pour tout visiteur direct de *.onrender.com (tous les chemins) ; jamais pour le relais (x-public-host autorisé), /api/sante ni le local.
- SITE_URL = https://biomouafsolution.com ; metadataBase, sitemap.xml et robots.txt sur le domaine public.
- Ruling: le relais est reconnu par x-public-host et non par un secret — un visiteur qui forge cet en-tête voit juste le site sur onrender, sans risque ; si faux, ajouter un secret partagé Worker/Render.
- Ruling: nouvelles adresses pour les 2 gammes (l'ancienne contenait « 10-kg ») — les anciens liens partagés tombent en 404 ; si gênant, ajouter une redirection des anciens slugs.
- Ruling: la 301 n'a qu'un test unitaire (l'e2e local tourne sans SITE_URL) ; vérification en ligne après déploiement.
- Note : « Programme Minceur 4 semaines » dit « aide à perdre du poids » (sans chiffre), laissé tel quel.

## Vitrine : barre, menu, accueil, promos (16/12, 3 demandes de Dario fusionnées)
- Migration 0022 : products.is_top, settings.announcement_fr/en et featured_product_id, fonction best_sellers (commandes payées seulement, sans exposer les commandes).
- Badge unique par carte : Promo > Nouveau (30 jours ou forcé) > Top vente (4 plus vendus ou forcé).
- Barre collante 60 px (logo, onglets en pastille sur grand écran, panier, cloche, menu), menu latéral droit 80 % (focus piégé, Échap, fond, glissement), bandeau d'annonce, bannière « En promo », 3 cartes de confiance, section boutique avec pastilles (Tous, Promos n, Nouveautés, espaces) et « Trier par », filtre dans l'adresse (?filtre=, ?tri=).
- Ruling: specs contradictoires (bannière image + « Voir les produits » vs carte « En promo » + « Découvrir ») — la plus récente gagne ; sans promo ni produit choisi, bannière de secours avec « Voir les produits ».
- Ruling: « Mes commandes » mène à /compte#commandes (pas de page dédiée).
- Ruling: le menu « 3 barres » existe aussi sur ordinateur, pour la langue et l'espace pro retirés de la barre.
- Simulation locale pour vérifier le rendu : tests/demo/simulation.sql (jamais en production).
- Dario ne veut plus de captures : il vérifie lui-même en ligne.

## Badges et témoignages avant/après (16/12, demande de Dario)
- Badge Nouveau rouge #E3262E, majuscules, ombre, pulsation 3 fois au chargement (coupée si l'appareil demande moins d'animations). Badge promo ~1,3x, prix en promo plus gros, ancien prix barré à côté (sans « FCFA » sur la carte pour tenir à 360 px).
- Migration 0023 : table testimonials (consentement obligatoire en base, statut en_attente/valide/refuse), bucket PRIVÉ « temoignages » (lecture : la cliente, la modération, ou une photo d'un témoignage validé ; servie par liens signés 1 h).
- Témoignages acceptés sur l'espace Minceur et les thés/tisanes (nom contenant thé, tisane, tea). Seule une cliente ayant un achat payé du produit peut en proposer un.
- Modération : /pro/temoignages pour le gérant et la diététicienne principale (valider, refuser, supprimer avec les photos).
- Ruling: « flouter le visage » = gros pixels sur le tiers haut de la photo, « corps seulement » = tiers haut coupé, faits sur le téléphone avant l'envoi (la photo d'origine ne quitte jamais l'appareil) — pas de détection de visage ; si le visage est plus bas, la modération refuse.
- Ruling: la section « Leurs résultats » n'existe pas tant qu'aucun témoignage n'est validé ; le bouton « Partager » s'affiche seul pour une acheteuse.

## Témoignages d'exemple (16/12, site en construction)
- Migration 0024 : testimonials.is_example (jamais validable), settings.show_example_testimonials (activé pour l'instant). Exemples visibles par tous quand l'interrupteur est activé, chaque carte marquée « Exemple – démonstration ».
- Ruling: Dario demandait un avant/après fabriqué à partir d'une photo de femme — refusé (faux résultat de perte de poids) ; exemples avec illustrations neutres « photo avant / photo après », sans chiffre de poids, jamais comptés dans « N témoignages ».

## 16/12 — Rendez-vous réparés + calendrier du mois

Cause : en ligne, aucun compte diététicien(ne) n'existe encore, donc `booking_boutiques()` ne proposait aucune boutique et la réservation était impossible.

- Migration 0025 : qui reçoit les rendez-vous = diététicien(ne) de la boutique, sinon diététicienne principale, sinon gérant ; horaires de consultation de la semaine (Réglages : jours, début, fin) utilisés quand aucune plage n'est saisie ce jour-là ; `get_month_slots` pour le calendrier ; créneaux pris d'EXEMPLE (≈35 %, 1 jour sur 6 complet) coupés par l'interrupteur d'exemples.
- `MonthCalendar` : mois entier, navigation (3 mois), jours libres / complets / fermés, créneaux du jour choisi.
- Tests : pgTAP calendrier (7), e2e calendrier en mobile 360 et ordinateur 1280 (jour complet d'exemple, réservation de bout en bout, réglage des horaires).

Rulings :
- Repli sur la diététicienne principale puis le gérant — sinon aucun rendez-vous possible tant que les comptes ne sont pas créés — coût si faux : les rendez-vous arrivent chez le gérant, qui peut les réassigner.
- Un seul interrupteur « exemples » pour témoignages et créneaux pris — plus simple pour Dario — coût si faux : on sépare plus tard en deux cases.

## 16/12 — Exemples dans les espaces vides + aperçu du gérant (suite du plan)

Plan relu : les 12 tâches sont faites. Ce qui manquait pour que Dario « voie à quoi le site ressemble » : des espaces vides partout (aucune commande, aucun rendez-vous, aucune diététicienne).

- `src/features/exemples/Examples.tsx` : données d'exemple non cliquables, encadré « Exemple – démonstration », affichées seulement si la liste est vide ET si la case « exemples » de Réglages est cochée. Aucune écriture en base.
- Branché sur : commandes boutique, livreur, agenda diététicienne et boutique, clientes, devis, notifications, espace client (rendez-vous, courbe, commandes), messages.
- Le gérant ouvre « Vue cliente » (/compte, /compte/messages) et « Vue livreur » (/pro/livreur) et « Clientes ».
- Test e2e exemples.spec.ts en mobile 360 et ordinateur 1280.

Rulings :
- Exemples affichés côté page, pas insérés en base — rien à nettoyer, pas de stock ni de paiement faussé — coût si faux : les exemples ne sont pas cliquables.
- Courbe de poids d'exemple quasi plate (72,0 → 71,9 kg) avec la mention « pas un résultat réel » — pas de promesse de kilos — coût si faux : aucune.

## 16/12 — Espace pro lent + « impossible de gérer » (retours de Dario)

Mesures avant (site en ligne, serveur réveillé, sans connexion) : 0,5 à 2 s par page ; même build en local : 0,05 s. Cause principale : le plan gratuit Render (0,1 processeur, 512 Mo, mise en veille après 15 min).
Corrections dans le code :
- connexion vérifiée sur place (getClaims, clés publiques en cache) au lieu d'un aller-retour au serveur d'authentification dans le middleware et dans chaque page ;
- barre de chargement immédiate sous l'onglet touché (useLinkStatus) ; error.tsx « Réessayer » dans /pro, /compte, /notifications ;
- sharp sans cache et sur un seul fil (mémoire).
Gestion :
- migration 0026 : témoignage « reçu » ajouté par la modération (publié tout de suite, accord de la cliente coché), jours fermés (closed_days, Réglages), plages saisies par le gérant ;
- onglets du gérant : Agenda (avec annulation), Disponibilités, Paiements RDV.
Tests : pgTAP gestion (5), e2e gestion.spec.ts mobile + ordinateur, suite complète 101.

Rulings :
- loading.tsx retirés : avec eux, l'écran ne se mettait pas toujours à jour après une action (6 tests rouges) — remplacés par la barre sous l'onglet — coût si faux : pas de squelette pendant le chargement.
- NODE_OPTIONS max-old-space-size non retenu : pas de gain mesuré, risque de dépasser 512 Mo.

## 16/12 — Champ numéro visible avant WhatsApp (demande de Dario)
- Le champ « Numéro WhatsApp » est toujours affiché sur /connexion. Tant que NEXT_PUBLIC_PHONE_LOGIN ≠ 1 (Meta pas encore activé), le bouton affiche un message clair (« arrive très bientôt, utilisez Google ») au lieu d'une erreur ; aucun appel à Supabase.
- Vérifié à 360 px et 1280 px avec un build NEXT_PUBLIC_PHONE_LOGIN=0. Ruling : pas de test e2e permanent (la suite tourne avec l'envoi actif) — coût si faux : régression non détectée automatiquement.

## 16/12 — Nom demandé à la première connexion (demande de Dario)
- Connexion par numéro (ou compte Google sans nom) : écran /bienvenue « Comment vous appelez-vous ? », une seule fois, puis retour vers la page prévue (panier, compte…).
- Tests : socle (nom demandé une fois, pas à la 2e connexion), commande (panier conservé après le nom), suite complète.

## 16/12 — Guide « comment faire » dans l'espace pro (en attendant Meta)
- Page /pro/guide + onglet « Guide » pour chaque rôle : sujets pas à pas, un exemple chiffré par sujet, bouton « Y aller » vers la bonne page. Textes dans messages (guide.*).
- Ruling: sujets filtrés par rôle (le livreur ne voit que la livraison) — moins de bruit pour l'équipe — si faux, tout montrer au gérant seulement.
- Tests : guide.spec.ts en 360 et 1280.

## 16/12 — Page publique « Leurs résultats »
- /temoignages : tous les témoignages validés (exemples si l'interrupteur est allumé), vrais d'abord, lien vers chaque produit. Onglet « Résultats » sur ordi, ligne ★ dans le menu mobile, 3 derniers sur l'accueil (défilement horizontal en mobile).
- Carte partagée TestimonialCard (fiche produit, page, accueil).
- Ruling: l'aperçu de l'accueil est placé entre les espaces et la grille de produits — visible sans trop repousser les produits — si faux, le descendre sous la grille.
- Tests : resultats.spec.ts en 360 et 1280.

## 16/12 — Page d'accueil retravaillée (retour de Dario : « ça ressemble à rien »)
- En-tête ordinateur : les onglets se coupaient au milieu des mots (« Accue/il », « Résulta/ts ») avec le nom de marque et le badge promo. Onglet « Accueil » retiré (le logo y mène), texte des onglets sur une ligne. Test e2e à 1024/1280/1440.
- (puis, à la demande de Dario) témoignages déplacés après les produits, et les 3 cartes Livré/Suivi/Paiement tout en bas.
- « Leurs résultats » : bloc teinté avec présentation + bouton à gauche, 1 ou 2 témoignages à droite, au lieu d'une carte seule perdue dans le vide.
- Barres de défilement masquées sur les bandes horizontales (espaces, filtres, témoignages).
- Bandeau promo : les « * » de la description deviennent des « · ».

## 16/12 — Fiche produit et numéros de paiement
- Fiche produit : les témoignages du produit sont sous la description ; sans témoignage, un encart « Leurs résultats : pas encore de témoignage » + lien vers tous les témoignages (plus de vide).
- Dario confirme : MTN Mobile Money +237 674 13 20 43 est le numéro définitif (plus provisoire). Orange Money définitif : +237 642 04 02 21.

## 16/12 — Vitrine façon shop.tecdaut.be (site de Dario) + boutique de Douala
- Dario : shop.tecdaut.be est son propre site, à reprendre fidèlement avec les couleurs Biomouaf. Repris : texte Inter, titres Fraunces, fond à halos, en-tête 64 px (nom de marque 22 px, onglets 15 px, bouton « Se connecter » avec icône), « Bonjour et bienvenue » + grand titre (30 à 46 px) avec « bien-être » en italique orange, bannière vedette arrondie 28 px en dégradé vert, grandes cartes de section, pastilles de filtre 15 px, cartes produit à photo pleine largeur, points du carrousel à gauche, nom en serif 17 px, prix en gras.
- Ruling : le bouton « Ajouter au panier » reste sur la carte (vente directe, contrairement à tecdaut) mais devient « 🛒 Ajouter » (nom accessible complet) pour tenir sur une ligne à 360 px.
- Ruling : les 3 cartes de confiance passent en lignes pleine largeur sur mobile (à 3 colonnes, « diététicienne » se coupait).
- Boutique Douala (Bonamoussadi, à côté de l'hôtel St James) : migration 0028 (mêmes numéros que Odza, point de retrait, bandeau). Zones de livraison de Douala à fixer par Dario.
- 16/12 (suite) : zones de Douala créées sur le modèle de Yaoundé (migration 0029) : Proche Bonamoussadi 1 000, Centre 1 500, Est/sud/Bonabéri 2 000 FCFA, livreurs de la boutique de Douala ; Douala retirée de l'envoi par agence. Téléphone boutique Douala +237 673 79 12 34.
- Ruling : répartition des quartiers de Douala par distance à Bonamoussadi, faite par Claude ; Dario peut la corriger dans « Zones ».
- 16/12 : Meta a refusé la vérification (« raison sociale absente du site »). Pied de page : « © BIOMOUAF SOLUTION · Entreprise individuelle · RCCM RC/YAO/2022/A/311 » sur toutes les pages (test legal.spec), puis nouvelle demande dans Meta.
- 16/12 : style tecdaut étendu aux autres pages publiques : utilitaires `page-title` / `section-title` (titres serif 28 à 40 px), fiche produit (photo en carte arrondie, titre 26 à 36 px, bouton 50 px, description en carte, témoignages en carte). 112 tests OK.
- 16/12 : « Produit d'essai Test » à 100 FCFA, stock 5 par boutique, en fin de liste (migration 0030), pour l'essai réel. À cacher au lancement.
- 16/12 : pied de page rangé en 3 colonnes (marque, « Nos boutiques » avec une carte par boutique et son numéro : Odza 674 13 20 43, Douala 673 79 12 34, contact) + ligne légale. Test legal.spec.

## 16/12 soir : page Témoignages de l'espace pro
- Dario : « c'est quoi ce truc 10… supprime ça et embellis la page ». Le bloc « Exemples (démonstration) · Ajouter 10 exemples » est retiré, ainsi que l'action de création d'exemples (ExampleButtons, createExampleTestimonials, deleteExampleTestimonials).
- Ruling : les exemples déjà en base restent gérés par l'interrupteur Réglages ; ils ne s'affichent jamais dans la modération. Coût si faux : aucun, la base de prod n'en a pas.
- Nouvelle mise en page : titre Fraunces + intro, pastilles À valider / Publiés / Refusés avec compteur, sections en panel, cartes avec photos Avant/Après étiquetées, citation, puces confidentialité/consentement, boutons 44 px.

## 16/12 soir : bloc Contact du pied de page (vérification Meta)
- Dario : ne garder que l'essentiel pour Meta, avec contact@biomouafsolution.com. Le bloc Contact affiche maintenant BIOMOUAF SOLUTION, Yaoundé, Cameroun, +237 6 94 25 37 17 et contact@biomouafsolution.com (lien Facebook retiré). brand.contact.email = contact@ partout (pages légales comprises). Les boutiques restent dans leur colonne.

## 16/12 nuit : rapidité (comparaison avec shop.tecdaut.be)
- Mesure : shop.tecdaut.be répond en ~0,2 s (HTML simple + un seul JS). biomouafsolution.com : 0,6 à 2,3 s par page publique, car chaque page est calculée par Render (0,1 CPU, s'endort) et même les fichiers JS passaient par Render (cf-cache-status DYNAMIC : le relais ne gardait rien).
- Relais Cloudflare : copie des fichiers statiques (1 an pour /_next/static, 1 jour pour le reste) et des pages publiques pour les visiteurs non connectés (fraîche 60 s, puis servie aussitôt pendant la mise à jour en arrière-plan, 7 jours max). Espace pro, compte, panier, API, POST et visiteurs connectés : toujours en direct.
- Mesuré en local (wrangler dev → Render réel) : accueil 2,3 s → 0,006 s à la 2e visite ; JS 0,16 s → 0,004 s.
- Ruling : un changement de prix ou de stock peut mettre jusqu'à ~1 min (et une visite) à apparaître sur les pages publiques. Le paiement et la commande relisent toujours la base. Coût si gênant : baisser FRESH_SECONDS.
- 16/12 Ruling (Dario, carte) : connexion par code WhatsApp SANS vérification Meta — Meta refuse les modèles « Authentification » aux entreprises non vérifiées. Le code demandé est gardé 10 min (`whatsapp_login_codes`, migration 0031) ; la cliente touche « Ouvrir WhatsApp et envoyer « Code » », le webhook `/api/whatsapp/webhook` lui répond avec le code (message libre, gratuit, fenêtre de 24 h). `WHATSAPP_CODE_MODE=modele` repasse au modèle `code_connexion` une fois l'entreprise vérifiée.

## 16/12 nuit : connexion Google et accueil personnalisé
- Faux message « La connexion avec Google n'a pas abouti » (présent depuis le début, d'après Dario) : le retour de Google arrive parfois deux fois ; le 2e échange de code échoue alors que la session est déjà ouverte. Le callback regarde maintenant si la personne est connectée avant de conclure à l'échec, et /connexion renvoie une personne déjà connectée vers son espace (ou `next`) sans message.
- Accueil : « 🌿 Bonjour <prénom> et bienvenue » pour la personne connectée (premier mot du nom). Les visiteurs connectés ne passent pas par la copie Cloudflare, donc pas de prénom servi à quelqu'un d'autre.

## 17/12 — Boutons plus rapides, alertes vivantes, « J'ai / Je n'ai pas »
- Plus de `router.refresh()` après les actions serveur (elles font déjà `revalidatePath`) : un aller-retour en moins par clic, roue `aria-busy` instantanée.
- `LiveBell` : vérifie les notifications toutes les 15 s, son + vibration, cloche qui sonne, badge qui clignote, bandeau « Voir / Fermer ».
- Migration 0031 : le gérant est prévenu des nouvelles commandes ; boutique et gérant prévenus quand le livreur livre.
- Migration 0032 : `order_items.available` + RPC `set_item_availability` ; la boutique coche chaque article, la cliente est prévenue si un article manque.
- Ruling : les commandes restent groupées par numéro (Dario s'est corrigé).
- 17/12 : Dario change le numéro Orange Money de paiement : +237 692 63 44 74 (migration 0039), pour toutes les boutiques.
- 17/12 10:10 : numéro Orange Money corrigé : +237 692 63 84 74 (migration 0040), toutes les boutiques.
- 17/12 : frais de retrait Mobile Money ajoutés au total (choix de Dario : 1,5 %, minimum 50 F, arrondi aux 50 F), réglables dans Réglages (migration 0041). Le seed les coupe pour les anciens tests ; tests dédiés les activent.

## 17/12 — Rendez-vous payés à l'avance

- Demandes de Dario : deux types « Consultation » (premier rendez-vous) et « Suivi » (rendez-vous suivants) ; tous les rendez-vous payés avant ; moitié remboursée en cas d'absence ; « En ligne » ou « En présentiel », la ville (Yaoundé / Douala) demandée seulement en présentiel.
- Migration 0043 : statut de paiement « attente », frais de retrait Mobile Money comme pour les commandes, créneau non payé libéré après 2 h (ou 1 h avant le début), RPC pay_appointment, mark_appointment_absent (remboursement = prix / 2), mark_appointment_refunded, notifications rdv_absence / rdv_rembourse.
- Page /compte/rendez-vous/[id] avec le même panneau de paiement que les commandes. Agenda diététicien : bloc « Rendez-vous passés à traiter » (absente / remboursé).
- Ruling : en ligne, le rendez-vous est rattaché à la boutique de Yaoundé (siège), sinon la première ; Yaoundé est la ville proposée par défaut en présentiel.
- Test notifications WhatsApp rendu robuste (traitement par lots de 50).

- 17/12 — Après chaque connexion (Google ou numéro, y compris après l'étape « nom » /bienvenue), on ouvre l'accueil, sauf si une page était demandée (`next` : panier, rendez-vous, devis). Vaut pour tous les rôles ; l'équipe garde le lien « Espace pro » dans l'en-tête.

## 17/12 — Invitation « Installer l'application »

- Demande de Dario : proposer l'installation à la personne connectée qui n'a pas encore installé l'application.
- InstallPrompt (src/features/install) : Android/Chrome via beforeinstallprompt (bouton « Installer »), iPhone/iPad : explication Partager > « Sur l'écran d'accueil ». Rien si déjà installée (mode standalone ou appinstalled) ; « Plus tard » / « J'ai compris » = plus rien pendant 14 jours. Manifest complété (id, scope, description, lang) + appleWebApp.
- Tests e2e adaptés à « l'accueil s'ouvre après chaque connexion » (autre fil) ; le menu se ferme maintenant au clic sur « Se déconnecter » (restait ouvert quand on se déconnecte depuis l'accueil).

## 17/12 — Équipe : ajout par numéro avec un nom

- Demande de Dario : Admin > Équipe > Ajouter une personne par son numéro (ex. un livreur), avec un nom retenu sur le site.
- Migration 0044 : table staff_phone_invites (numéro +2376XXXXXXXX, nom, rôle, boutique), RPC invite_staff_phone / remove_phone_invite, normalize_cm_phone. Le rôle et le nom s'appliquent quand le numéro est prouvé (code saisi, déclencheur zz_on_auth_user_phone_invite), tout de suite si le compte existe. On ne se fie jamais au numéro tapé dans un profil. Invitation Google : nom facultatif aussi (invite_staff_named, staff_invites.full_name).
- Formulaire : « Avec son numéro (code WhatsApp) » par défaut, ou « Avec Google (Gmail) » ; nom obligatoire.

## 17/12 soir — Commandes de Douala sans notification

- Constat (inventaire en ligne) : la commande n° 17 (Douala) est « en attente de paiement » ; par choix (0036) personne n'était prévenu avant l'envoi du code. Les n° 15 et 16 (Yaoundé) non plus. Et aucun compte vendeur·se n'est rattaché à Douala (seuls les gérants le seraient).
- Migration 0045 : l'équipe (gérants + vendeur·se de la boutique) est prévenue dès la commande (« commande_attente », sans montant : il n'est pas encore calculé à l'insertion), puis à l'envoi du code (« commande_nouvelle »).
- 19:38 Dario : « Non retire ça » (pas d'alerte avant paiement). Migration 0046 : retour au comportement 0036, alertes « commande_attente » supprimées. L'équipe n'est prévenue qu'à l'envoi du code.

## 17/12 soir — Alertes sur le téléphone (Web Push)

- Demande de Dario : alertes comme Uber Driver, SEULEMENT pour la commande payée (gérants + vendeur·se) et la livraison confiée (livreur).
- Migration 0047 : push_subscriptions (RLS : ses propres téléphones), app_keys (clés VAPID créées par le serveur lui-même, lisibles par le seul service : personne n'a de secret à recopier), notifications.push_status.
- src/lib/push.ts : flushPush() envoie les notifications commande_nouvelle / livraison_attribuee pas encore parties (30 min), appelé par after() après place_order payé, resubmit_payment, accept_quote, assign_livreur, et par la route WhatsApp en secours. Service worker servi par /api/push/sw (Service-Worker-Allowed: /), bannière qui reste (requireInteraction), vibration, clic = ouvre la commande.
- Bloc « Alertes sur ce téléphone » en haut de l'espace pro (gérant, vendeur·se, livreur) : Activer / Envoyer un essai / Désactiver. iPhone : seulement dans l'application installée (iOS 16.4+).
- 20:35 Dario : plus de bloc « Alertes sur ce téléphone » ni d'essai. L'autorisation est demandée une seule fois, au premier toucher dans l'espace pro (gérant, vendeur·se, livreur), puis tout est silencieux.
- 20:41 Dario : page de paiement réécrite en 5 étapes numérotées (opérateur, composer #150#/*126# et envoyer le montant au numéro, coller le SMS, envoyer le code, vérification par la boutique), textes inutiles retirés. Même panneau pour les rendez-vous.

## 17/12 soir : trafic du site (espace gérant)

- Demande de Dario : voir le nombre de personnes en ligne maintenant, et les visiteurs / personnes connectées par jour, mois et an, avec un graphique, sans surcharger le site.
- Migration 0049 : table site_visits (une ligne par appareil et par jour, jour du Cameroun), RPC ping_visite (anon + connectés), trafic_en_ligne et trafic_stats (gérant seul). Table fermée au public (droits explicites, exception ajoutée au test droits).
- VisitPing (src/features/trafic) dans le layout : le navigateur prévient directement Supabase à chaque page ouverte, puis une fois par minute si l'onglet est affiché. Render n'est pas sollicité, la copie Cloudflare des pages publiques reste intacte. Les robots de test ne comptent pas (sauf localStorage bm-trafic-test).
- Page /pro/gerant/trafic (onglet « Trafic ») : en ligne maintenant (vu dans les 2 min 30, mis à jour toutes les 30 s), tuiles aujourd'hui / mois / année, graphique en barres par jour (30 j), par mois (12 mois), par an, tableau des chiffres.
- Ruling : une personne = un appareil (téléphone ou ordinateur) ; « connectées » = comptes différents ; les visites de l'équipe (tout rôle sauf client) ne sont pas comptées. Le comptage commence à la mise en ligne, pas d'historique avant.
