# Dupliquer le site pour une autre entreprise

Le code ne contient aucun nom d'entreprise : tout ce qui est propre à l'entreprise est dans les fichiers ci-dessous. Un test (`tests/unit/brand.test.ts`) vérifie qu'aucun nom ne s'est glissé ailleurs.

## 1. Ce qu'on change dans le code

| Fichier | Contenu |
|---|---|
| `src/config/brand.ts` | nom, domaine, couleurs, adresse, téléphone, e-mail, Facebook, pays (indicatif, longueur des numéros), monnaie, fuseau horaire, langues |
| `messages/fr.json`, `messages/en.json` | tous les textes du site, y compris la Politique de confidentialité et les Conditions d'utilisation (section `legal`) |
| `public/brand/` | `logo-256.webp` (en-tête), `icon-192.png`, `icon-512.png`, `apple-icon.png` |
| `src/app/favicon.ico` | icône d'onglet |
| `supabase/migrations/20261215000012_gerant_initial.sql` | adresse Google du premier gérant (les suivants s'ajoutent dans Espace pro → Équipe) |
| `render.yaml` | nom du service, branche |
| `supabase/seed.sql` | données de démonstration, **locales uniquement** (jamais envoyées en ligne) |

## 2. Les comptes à créer

1. **GitHub** : nouveau dépôt privé, copier le code, installer l'application Claude si besoin.
2. **Supabase** : nouveau projet. Dans GitHub → Settings → Secrets and variables → Actions :
   secrets `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` ; variables `SUPABASE_PROJECT_REF`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`.
   Chaque envoi sur la branche de travail applique les migrations (workflow « Déployer la base Supabase »).
3. **Render** : New → Blueprint → choisir le dépôt (lit `render.yaml`). Renseigner `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`.
4. **Connexion Google** :
   - Google Cloud → Google Auth Platform : écran de connexion (nom, e-mail, page d'accueil, `/confidentialite`, `/conditions`), public Externe, Publier.
   - Clients → Application Web : origine `https://<site>`, redirection `https://<ref>.supabase.co/auth/v1/callback`.
   - Supabase → Authentication → Providers → Google : ID client + secret. URL Configuration : Site URL `https://<site>`, Redirect URL `https://<site>/api/auth/callback`.
5. **WhatsApp (facultatif)** : Meta Business, appli WhatsApp, numéro dédié, modèle approuvé « notification » avec un seul paramètre texte. Sur Render : `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`.

## 3. Le catalogue

Remplir `docs/modele-produits.csv`, mettre les photos dans un dossier, puis :

```
SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SECRET_KEY=… npx tsx scripts/import-products.ts produits.csv photos/
```

Les photos trop petites ou floues sont listées dans `photos/photos-a-refaire.txt`.

## 4. Vérifier en local

```
npx supabase start
npm run build && npm run start
npm test && npm run test:db && npm run test:integration
CHROME_PATH=/usr/bin/google-chrome npx playwright test
```
