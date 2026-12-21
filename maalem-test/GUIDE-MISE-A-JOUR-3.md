# Maalem — mise à jour n° 3 (préparation du test de 30 jours)

Ce qui change :
- **E-mails automatiques** (via Brevo) :
  - aux maalems concernés pour chaque nouvelle demande ;
  - au client quand un maalem accepte, quand le devis est prêt ou ajusté, quand le maalem part, et à la fin des travaux ;
  - au maalem quand le devis est accepté ou refusé ;
  - à l'autre partie et à vous en cas d'annulation ;
  - à vous pour chaque nouveau dossier de maalem.
- **Alertes pour vous** :
  - demande sans maalem après 15 minutes ;
  - devis pas envoyé 1 heure après l'acceptation ;
  - devis sans réponse du client après 2 heures.
- **Bouton « Besoin d'aide ? »** sur chaque commande et dans l'aide. Il ouvre WhatsApp vers le 06 50 74 66 26 avec le numéro de la demande.
- **Paiement en espèces pendant le test**. C'est affiché clairement ; la carte et Cash Plus sont marqués « simulé ».
- **Annulation et refus de devis avec motif** :
  - le client peut annuler jusqu'au départ du maalem ;
  - le maalem peut aussi se désister avant de partir.
- **Questionnaire de fin de mission** pour le client et le maalem : note de recommandation de 0 à 10, plus un commentaire.
- **Administration → « Suivi du test »** :
  - chiffres clés ;
  - motifs de refus et d'annulation ;
  - derniers avis ;
  - bouton **Sauvegarde (export)** qui télécharge toute la base.

---

## Étape 1 — Base de données (une seule fois, AVANT la mise en ligne)
Supabase → **SQL Editor** → **New query** → collez tout `supabase/mise-a-jour-3.sql` → **Run**.
Vous devez voir « Success. No rows returned ». Ne lancez jamais `schema.sql`.

## Étape 2 — Fonction des e-mails (`notify`)
1. Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Nom : `notify`. Remplacez tout le code par le contenu de `supabase/functions/notify/index.ts`.
3. Cliquez sur **Deploy function**. Laissez **Verify JWT** activé.

## Étape 3 — Fonction des alertes (`alerts`)
1. Même chemin, nom : `alerts`, avec le contenu de `supabase/functions/alerts/index.ts`.
2. Cliquez sur **Deploy function**.
3. Ensuite, dans les réglages de la fonction (onglet **Details**), **désactivez « Verify JWT »**. Cette fonction n'envoie qu'à vous, et chaque alerte une seule fois.

## Étape 4 — Lancer les alertes toutes les 10 minutes
1. Supabase → **Integrations** → **Cron** (activez-le s'il le demande) → **Create job**.
2. Nom : `alertes-maalem`. Fréquence : `*/10 * * * *` (toutes les 10 minutes).
3. Type : **Supabase Edge Function** → fonction `alerts` → méthode POST.
4. Cliquez sur **Create**.

## Étape 5 — Secrets (Edge Functions → Secrets)
- `BREVO_API_KEY` : déjà ajouté.
- Facultatif : `MAIL_FROM` = adresse d'expédition, si ce n'est pas ziaratounassouma@gmail.com. Elle doit être validée dans Brevo (Expéditeurs).
- Facultatif : `ADMIN_EMAIL` = adresse qui reçoit les alertes, par défaut ziaratounassouma@gmail.com.

Remarque : avec une adresse Gmail comme expéditeur, certains e-mails peuvent arriver dans les indésirables. Demandez aux testeurs de vérifier ce dossier et de marquer Maalem « Non spam ». Pour le lancement public, utilisez une adresse sur votre propre nom de domaine.

## Vérifier que ça marche
- Faites une demande avec un compte client. Le maalem doit recevoir un e-mail « Nouvelle demande ».
- Le journal des envois est dans Supabase → **Table Editor** → `mail_log`. Si `ok` est à `false`, la colonne `detail` donne la raison (clé Brevo, expéditeur non validé…).
- Sans action d'un maalem, vous recevez une alerte au bout de 15 à 25 minutes.
