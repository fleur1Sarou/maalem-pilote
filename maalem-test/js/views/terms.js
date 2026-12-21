// Conditions d'utilisation et responsabilités : Maalem est un intermédiaire
import { t } from '../i18n.js';
import { topbar } from '../ui.js';
import { COMMISSION, DEPOSIT } from '../store.js';

const pct = v => Math.round(v * 100) + ' %';
const S = [
  ['1. Le rôle de Maalem', [
    'Maalem est une plateforme de mise en relation. Elle permet à des clients de trouver des artisans indépendants (les « maalems ») et de suivre leur intervention.',
    'Maalem n\'est pas l\'employeur des artisans et ne réalise pas les travaux. Le contrat de prestation est conclu directement entre le client et l\'artisan.',
    `Pour ce service, Maalem perçoit une commission de ${pct(COMMISSION)} sur chaque prestation payée, à la charge de l'artisan.`,
  ]],
  ['2. Les responsabilités de l\'artisan', [
    'Il exerce en son nom, avec les autorisations, assurances et compétences nécessaires à son métier.',
    'Il fixe librement ses prix. Il fait son diagnostic à distance (description, photos, messages, appel) et envoie un devis clair. Il ne se déplace qu\'une fois ce devis accepté par le client.',
    'Il respecte le devis accepté. S\'il constate sur place un travail différent, il propose un ajustement dans l\'application et ne le réalise qu\'après l\'accord du client ; sans accord, le devis de départ s\'applique.',
    'Il ne reçoit que les demandes de son métier, proches de lui et sur ses créneaux de disponibilité : il tient ces informations à jour et honore les rendez-vous acceptés.',
    'Il est seul responsable de la qualité, de la sécurité et de la conformité de ses travaux, du matériel qu\'il fournit et des dommages qu\'il pourrait causer.',
    'Il fournit des informations exactes (identité, CNIE, métier) et se comporte avec respect chez le client.',
    'Il règle les commissions dues sur les prestations payées en espèces.',
  ]],
  ['3. Les responsabilités du client', [
    'Il décrit honnêtement le problème, donne une adresse exacte et permet l\'accès au lieu d\'intervention au créneau choisi.',
    'Il donne des informations et des photos fidèles pour permettre un diagnostic à distance juste.',
    `Refuser un devis est gratuit. S'il l'accepte, il paie l'acompte (${pct(DEPOSIT)}), ce qui confirme le rendez-vous, puis le solde à la fin des travaux. Un ajustement du devis sur place n'est dû que s'il l'accepte.`,
    'Il vérifie le travail à la fin de l\'intervention et laisse un avis sincère.',
    'Il se comporte avec respect envers l\'artisan.',
  ]],
  ['4. Les engagements de Maalem', [
    'Vérifier l\'identité des artisans (CNIE, photo de profil et selfie, avec une vérification automatique par un service spécialisé) avant de les accepter sur la plateforme.',
    'Faire accepter le devis par les deux parties avant tout déplacement, garder une trace des échanges, des devis, des étapes et des paiements.',
    'Proposer une médiation en cas de désaccord signalé dans les 30 jours après l\'intervention, et suspendre les comptes qui ne respectent pas ces règles.',
    'Maalem ne peut pas être tenue responsable de l\'exécution des travaux, des retards ou des dommages causés par l\'une ou l\'autre des parties.',
  ]],
  ['5. Données personnelles', [
    'Les informations saisies (nom, téléphone, adresse, photos) servent uniquement au fonctionnement du service. Les photos de CNIE ne sont visibles que par l\'artisan concerné et l\'équipe de vérification. La vérification automatique d\'identité est confiée au prestataire Didit, qui traite la photo de la carte et une courte vidéo du visage uniquement pour cette vérification.',
    'Vous pouvez demander la suppression de votre compte et de vos données à tout moment auprès de l\'équipe Maalem.',
  ]],
  ['6. Phase de test', [
    'Cette version est un test. Les paiements sont enregistrés dans l\'application mais aucun argent n\'est prélevé.',
  ]],
];

export function terms() {
  return { html: `<div class="screen">${topbar(t('terms_title'), t('terms_sub'))}
    <div class="scroll tight">
      ${document.documentElement.lang !== 'fr' ? `<div class="card soft small">${t('terms_fr_only')}</div>` : ''}
      <div class="card amber"><b>${t('terms_key')}</b></div>
      ${S.map(([h, items]) => `<div class="card" lang="fr" dir="ltr"><b style="font-size:16px">${h}</b><ul style="margin:0;padding-inline-start:18px;display:flex;flex-direction:column;gap:6px">${items.map(i => `<li class="small">${i}</li>`).join('')}</ul></div>`).join('')}
    </div></div>` };
}
