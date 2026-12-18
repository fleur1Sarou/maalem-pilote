# Maalem — version de test avec votre entourage

Application web (installable sur le téléphone) qui met en relation des clients et des artisans au Maroc.
Cette version est **vierge** : aucune donnée de démonstration. Chaque personne crée son compte avec son **e-mail** et reçoit un **code à 6 chiffres**. Toutes les données sont partagées en direct entre les téléphones grâce à **Supabase**.

Maalem est un **intermédiaire** : commission de **10 %** sur chaque prestation, conditions et responsabilités acceptées à l'inscription (page « Conditions »).

Coût de la phase de test : **0 MAD** (GitHub, Vercel, Supabase, Brevo et OpenStreetMap en offres gratuites).

---

## Étape 1 — Créer la base Supabase (10 min)

1. Allez sur **supabase.com** → **Start your project** → connectez-vous avec GitHub.
2. **New project** :
   - Name : `maalem`
   - Database Password : cliquez sur **Generate a password** et gardez-le dans un endroit sûr (vous n'en aurez pas besoin dans l'application)
   - Region : **West EU (Paris)** ou **Central EU (Frankfurt)**, les plus proches du Maroc
   - **Create new project**, puis attendez 1 à 2 minutes.
3. Dans le menu de gauche : **SQL Editor** → **New query**.
4. Ouvrez le fichier `supabase/schema.sql` de ce dossier, copiez **tout** son contenu, collez-le, puis cliquez sur **Run**. Le message « Success. No rows returned » doit s'afficher.
5. Récupérez les deux codes de connexion : bouton **Connect** en haut (ou **Project Settings → API Keys** et **Data API**) :
   - **Project URL** : `https://xxxxxxxx.supabase.co`
   - **anon public** (ou **publishable**) **key** : une longue suite de caractères
   - ⚠️ Ne copiez jamais la clé **service_role** / **secret**.

## Étape 2 — Envoyer les codes par e-mail avec Brevo (10 min)

Sans cette étape, Supabase n'envoie que 2 e-mails par heure, et seulement aux membres de votre équipe : vos testeurs ne recevraient pas leur code.

1. Créez un compte gratuit sur **brevo.com**. L'offre gratuite permet 300 e-mails par jour.
2. Dans Brevo : **Senders, domains & dedicated IPs → Senders → Add a sender**. Entrez le nom « Maalem » et votre adresse e-mail, puis confirmez-la avec le lien reçu.
3. Dans Brevo : **SMTP & API → SMTP**. Notez :
   - SMTP server : `smtp-relay.brevo.com`, port `587` ;
   - Login (une adresse du type `xxxx@smtp-brevo.com`) ;
   - créez une **SMTP key** (le mot de passe SMTP).
4. Dans Supabase : **Authentication → Emails → SMTP Settings** → activez **Enable custom SMTP** :
   - Sender email : l'adresse validée à l'étape 2 ; Sender name : `Maalem` ;
   - Host : `smtp-relay.brevo.com` ; Port : `587` ;
   - Username : le login Brevo ; Password : la SMTP key ;
   - cliquez sur **Save**.
5. Dans Supabase : **Authentication → Rate Limits** → montez « Rate limit for sending emails » à **100** par heure, puis **Save**.

## Étape 3 — Le texte de l'e-mail avec le code (5 min)

Dans Supabase : **Authentication → Emails → Templates**. Modifiez **deux** modèles, **Confirm sign up** et **Magic link**. Pour chacun :

- Subject : `Votre code Maalem`
- Body (remplacez tout) :

```html
<h2>Votre code de connexion Maalem</h2>
<p>Entrez ce code dans l'application :</p>
<p style="font-size:28px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
<p>Il est valable 1 heure. Si vous n'avez rien demandé, ignorez ce message.</p>
```

Cliquez sur **Save** pour chacun.

Pour réduire l'arrivée dans les spams, envoyez un e-mail test à votre propre adresse et marquez-le « Pas un spam ».

## Étape 4 — Brancher l'application (2 min)

Ouvrez `js/config.js` et remplacez les deux lignes :

```js
export const SUPABASE_URL = 'https://xxxxxxxx.supabase.co';
export const SUPABASE_ANON_KEY = 'votre-clé-anon';
```

(Sur GitHub : ouvrez le fichier, cliquez sur le crayon ✏️, modifiez, puis **Commit changes**.)

## Étape 5 — Mettre à jour GitHub et Vercel

1. Sur GitHub, ouvrez votre dépôt puis le dossier **maalem**.
2. **Add file → Upload files** : glissez **tout le contenu** du nouveau dossier (les fichiers de même nom sont remplacés).
3. **Commit changes**. Vercel republie tout seul en 30 secondes, à la même adresse (Root Directory = `maalem`).
4. Ouvrez l'application : vous devez voir l'écran d'accueil vert, et non « Application pas encore branchée ».

## Étape 6 — Devenir administratrice

1. Dans l'application, créez votre compte (« J'ai besoin d'un artisan ») avec votre e-mail.
2. Dans Supabase → **SQL Editor** → **New query**, lancez (avec votre e-mail) :

```sql
update profiles set role = 'admin' where email = 'vous@exemple.com';
```

3. Rechargez l'application : vous arrivez sur le tableau de bord d'administration.

## Étape 7 — Inviter vos testeurs

Envoyez l'adresse Vercel par WhatsApp. Chacun :

- ouvre le lien puis « Ajouter à l'écran d'accueil » ;
- choisit « J'ai besoin d'un artisan » ou « Je suis artisan » ;
- entre son e-mail et le code reçu.

Les artisans attendent votre validation (Administration → Prestataires : comparez le selfie et la CNIE, puis « Valider »). Leur écran s'ouvre tout seul dès que vous validez.

**Conseils pour le test :**

- Les artisans gardent l'application ouverte et passent « En ligne » : leur téléphone vibre quand une demande arrive. Il n'y a pas encore de notifications quand l'app est fermée.
- Pendant un trajet, l'artisan autorise la localisation : le client voit sa position en direct sur la carte.
- Les paiements sont enregistrés mais **aucun argent n'est prélevé**.
- Administration → Réglages → **Exporter** : fichiers Excel (CSV) des demandes avec les heures de chaque étape, des utilisateurs et des avis, pour analyser votre test.
- Administration → **Publicités** : ajoutez les annonces de vos partenaires (titre, texte, image, lien).
- Administration → Réglages → **Fêtes et animations** : aperçu de chaque fête sur votre téléphone seulement.
- Pour tout effacer et recommencer : relancez `supabase/schema.sql` dans Supabase.

---

## Fêtes animées

Le bandeau d'accueil change de décor et une animation joue une fois par jour pendant :

- **Fêtes religieuses** (calendrier hégirien, la date marocaine peut varier d'un jour) : Ramadan, Aïd al-Fitr, Aïd al-Adha, Achoura, Nouvel an de l'Hégire, Mawlid.
- **Fêtes nationales** : Manifeste de l'Indépendance (11 janvier), Yennayer (13 et 14 janvier), Fête du Travail, Fête du Trône (30 juillet), Oued Eddahab, Révolution du Roi et du Peuple, Fête de la Jeunesse, Marche verte (6 novembre), Indépendance (18 novembre).
- **Calendrier classique** : Nouvel an, Saint-Valentin, 8 mars, fête des mères (dernier dimanche de mai), fête des pères, rentrée, été, fin d'année.

La liste se modifie dans `js/events.js`.

## Fichiers

```
index.html, sw.js, manifest.webmanifest   page, hors ligne, installation
css/app.css                               styles
js/config.js                              ← vos deux codes Supabase
js/backend.js, js/store.js                connexion et données partagées
js/events.js                              fêtes et animations
js/map.js                                 carte OpenStreetMap (sans clé)
js/views/*.js                             écrans client, artisan, admin, conditions
supabase/schema.sql                       base de données et règles de sécurité
```
