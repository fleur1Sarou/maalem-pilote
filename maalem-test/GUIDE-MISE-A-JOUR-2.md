# Maalem — mise à jour n° 2

Ce qui change :
- **Connexion** : vous restez connecté sur votre téléphone. Vous pouvez aussi créer un **mot de passe** pour vous reconnecter sans attendre de code. Le champ du code accepte 6 à 8 chiffres.
- **Cartes** : choix de l'adresse exacte sur une carte au moment de la demande, carte des maalems en ligne sur chaque métier, suivi du trajet.
- **Photo de profil obligatoire** pour les prestataires. Elle se change dans leur profil.
- **Devis avant le déplacement** : le maalem fait son diagnostic à distance (description, photos, messages, appel) et envoie son devis. Il ne part de chez lui qu'une fois le devis accepté par le client et l'acompte payé. Refuser un devis est gratuit. Si, sur place, le travail est différent, le maalem propose un ajustement : le client doit l'accepter, sinon le devis de départ reste valable.
- **Correspondance des offres** : une demande n'est envoyée qu'aux maalems du bon métier, disponibles au créneau choisi (jour + matin, après-midi ou soir, ou urgence) et assez proches. Chaque maalem règle sa distance maximale dans son profil.
- **Vérification des candidatures par IA** (Didit) : photo de la CNIE + courte vidéo du visage. Si tout est bon, le compte est activé tout seul ; sinon le dossier reste à l'équipe.

---

## Étape 1 — Mettre à jour la base (une seule fois)

1. Supabase → votre projet **maalem-test** → **SQL Editor** → **New query**.
2. Ouvrez le fichier `supabase/mise-a-jour-2.sql`, copiez tout, collez, puis cliquez sur **Run**.
3. Vous devez voir « Success. No rows returned ».

⚠️ Ne lancez **jamais** `schema.sql` : il efface toutes les données du test. On ne lance que les fichiers « mise-a-jour ».

## Étape 2 — Remplacer les fichiers sur GitHub

1. Dézippez `maalem-test.zip` sur votre ordinateur.
2. GitHub → dépôt **maalem-pilote** → ouvrez le dossier **maalem-test**.
3. **Add file → Upload files**. Faites glisser **tout le contenu** du dossier dézippé (les dossiers `css`, `js`, `supabase` et les fichiers `index.html`, `sw.js`, etc.). Les fichiers du même nom sont remplacés.
4. En bas : **Commit changes**.
5. Vercel redéploie tout seul en 1 minute environ. Sur le téléphone, fermez puis rouvrez l'application (ou rechargez la page deux fois).

Le fichier `js/config.js` contient déjà votre adresse Supabase et votre clé publique : rien à refaire.

## Étape 3 — Brancher la vérification par IA (Didit)

Tant que cette étape n'est pas faite, rien ne casse : les dossiers restent validés à la main dans l'administration, comme avant.

### 3a. Créer le compte Didit
1. Allez sur **business.didit.me** et créez un compte (gratuit pour commencer).
2. Créez un **workflow** de vérification d'identité (KYC) avec : **ID Verification** (lecture et authenticité de la carte), **Liveness** (personne réelle) et **Face Match** (le visage correspond à la carte). Autorisez le Maroc / la CNIE.
3. Notez le **Workflow ID** du workflow.
4. Dans **API & Webhooks**, copiez votre **API key**. Ne l'envoyez à personne, ni dans le chat. Elle va **uniquement** dans les secrets Supabase (étape 3c).

Coût : le plan gratuit donne environ 30 vérifications complètes par mois, assez pour le test.

### 3b. Créer les deux fonctions dans Supabase
1. Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Nom : `kyc-start`. Remplacez tout le code par le contenu de `supabase/functions/kyc-start/index.ts`. Cliquez sur **Deploy function**.
3. Recommencez avec le nom `kyc-check` et le contenu de `supabase/functions/kyc-check/index.ts`.
4. Laissez l'option **Verify JWT** activée (réglage par défaut).

### 3c. Ajouter les secrets
Supabase → **Edge Functions** → **Secrets** → ajoutez ces trois lignes :

| Nom | Valeur |
|---|---|
| `DIDIT_API_KEY` | la clé API copiée sur Didit |
| `DIDIT_WORKFLOW_ID` | l'identifiant du workflow |
| `SITE_URL` | `https://maalem-pilote-maalem-test.vercel.app` |

### 3d. Activer la vérification dans l'application
1. GitHub → `maalem-test/js/config.js` → icône crayon.
2. Dernière ligne : remplacez `KYC_ENABLED = false` par `KYC_ENABLED = true`.
3. **Commit changes**.

### Comment ça marche ensuite
- Le prestataire termine son inscription, puis touche **Vérifier mon identité**. Il photographie sa CNIE et filme son visage quelques secondes, puis il revient dans Maalem.
- **Vérifié** → compte activé et mis en ligne automatiquement.
- **Refusé** → il peut recommencer ; vous voyez le résultat dans l'administration.
- **À revoir** → le dossier reste en attente et vous décidez dans **Prestataires → Voir**. Le bouton **Revérifier (IA)** relit le résultat chez Didit.

Données personnelles : la photo de la carte et la vidéo du visage sont des données biométriques. Pour le lancement public, déclarez ce traitement à la CNDP (loi 09-08). Les conditions de l'application mentionnent déjà Didit.

---

## Pour les testeurs
- **Mot de passe** : à l'inscription (facultatif), ou plus tard dans **Profil → Créer ou changer mon mot de passe**. À l'écran de connexion, touchez **J'ai un mot de passe**.
- Pour rester connecté sur iPhone : dans Safari, touchez **Partager → Sur l'écran d'accueil** et ouvrez toujours Maalem depuis cette icône.
- Prestataires : passez **En ligne** et réglez vos créneaux et votre distance dans le profil. Sinon les demandes ne vous parviennent pas.
