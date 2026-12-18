// Conditions d'utilisation et responsabilités : Maalem est un intermédiaire
import { t } from '../i18n.js';
import { topbar } from '../ui.js';
import { COMMISSION, DEPOSIT, DIAG_FEE } from '../store.js';

const pct = v => Math.round(v * 100) + ' %';
const S = [
  ['1. Le rôle de Maalem', [
    'Maalem est une plateforme de mise en relation. Elle permet à des clients de trouver des artisans indépendants (les « maalems ») et de suivre leur intervention.',
    'Maalem n\'est pas l\'employeur des artisans et ne réalise pas les travaux. Le contrat de prestation est conclu directement entre le client et l\'artisan.',
    `Pour ce service, Maalem perçoit une commission de ${pct(COMMISSION)} sur chaque prestation payée, à la charge de l'artisan.`,
  ]],
  ['2. Les responsabilités de l\'artisan', [
    'Il exerce en son nom, avec les autorisations, assurances et compétences nécessaires à son métier.',
    'Il fixe librement ses prix, établit un devis clair avant les travaux et respecte le devis accepté.',
    'Il est seul responsable de la qualité, de la sécurité et de la conformité de ses travaux, du matériel qu\'il fournit et des dommages qu\'il pourrait causer.',
    'Il fournit des informations exactes (identité, CNIE, métier) et se comporte avec respect chez le client.',
    'Il règle les commissions dues sur les prestations payées en espèces.',
  ]],
  ['3. Les responsabilités du client', [
    'Il décrit honnêtement le problème, donne une adresse exacte et permet l\'accès au lieu d\'intervention au créneau choisi.',
    `Il paie les frais de diagnostic (${DIAG_FEE} MAD) si le maalem s'est déplacé, l'acompte (${pct(DEPOSIT)}) s'il accepte le devis, puis le solde à la fin des travaux.`,
    'Il vérifie le travail à la fin de l\'intervention et laisse un avis sincère.',
    'Il se comporte avec respect envers l\'artisan.',
  ]],
  ['4. Les engagements de Maalem', [
    'Vérifier l\'identité des artisans (CNIE et selfie) avant de les accepter sur la plateforme.',
    'Afficher le devis avant les travaux, garder une trace des échanges, des étapes et des paiements.',
    'Proposer une médiation en cas de désaccord signalé dans les 30 jours après l\'intervention, et suspendre les comptes qui ne respectent pas ces règles.',
    'Maalem ne peut pas être tenue responsable de l\'exécution des travaux, des retards ou des dommages causés par l\'une ou l\'autre des parties.',
  ]],
  ['5. Données personnelles', [
    'Les informations saisies (nom, téléphone, adresse, photos) servent uniquement au fonctionnement du service. Les photos de CNIE ne sont visibles que par l\'artisan concerné et l\'équipe de vérification.',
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
