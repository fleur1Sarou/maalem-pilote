// Éléments communs aux écrans client et maalem : aide WhatsApp, motifs, questionnaire de fin de mission
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { esc, toast } from '../util.js';
import { request, setStatus, addMessage, save, notifyEvent, sendFeedback, myFeedback, waLink, db } from '../store.js';
import { sheet, close } from '../ui.js';
import { rerender } from '../router.js';

// Bouton « Besoin d'aide ? » qui ouvre WhatsApp avec le numéro de la demande
export function helpCard(r) {
  const link = waLink(t('wa_text', { id: r ? r.id : '' }));
  if (!link) return '';
  return `<a class="card tap row" href="${link}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit;gap:12px">
    <span class="av" style="background:#25D366;color:#fff">${icon('chat', 20)}</span>
    <div class="grow"><b>${t('need_help')}</b><div class="small muted">${t('need_help_sub')}</div></div>${icon('next', 18, 'class="flip"')}</a>`;
}

// Pendant le test, les paiements se font en espèces
export const cashNote = () => `<div class="card amber small row top">${icon('wallet', 18)}<span>${t('cash_test_note')}</span></div>`;

const CANCEL_CLIENT = ['plus_besoin', 'trop_long', 'trouve_ailleurs', 'prix', 'autre'];
const CANCEL_PRO = ['indispo', 'trop_loin', 'hors_competence', 'client_injoignable', 'autre'];
const REFUSE = ['trop_cher', 'delai', 'trouve_ailleurs', 'pas_clair', 'autre'];

function reasonSheet(kind, r, reasons, warning = '') {
  sheet(`<h2 style="font-size:20px">${t(kind === 'refuse' ? 'refuse_title' : 'cancel_title')}</h2>
    ${warning ? `<div class="card amber small">${warning}</div>` : ''}
    <form class="col gap16" data-form="reason" data-kind="${kind}" data-id="${r.id}">
      <div class="col" style="gap:8px">${reasons.map((k, i) => `<label class="radio"><input type="radio" name="reason" value="${k}" ${i === 0 ? 'checked' : ''} style="accent-color:var(--g)"><span>${t('rs_' + k)}</span></label>`).join('')}</div>
      <label class="field"><span>${t('reason_detail')} <span class="muted small">${t('optional')}</span></span><textarea class="input" name="detail" style="min-height:60px"></textarea></label>
      <button class="btn ${kind === 'refuse' ? '' : 'red'}">${t(kind === 'refuse' ? 'refuse_confirm' : 'cancel_confirm')}</button>
    </form>`);
}
export function askCancel(r, role) {
  const late = ['confirmed', 'enroute', 'arrived'].includes(r.status);
  reasonSheet(role === 'client' ? 'cancel' : 'pro-cancel', r, role === 'client' ? CANCEL_CLIENT : CANCEL_PRO,
    late ? t(role === 'client' ? 'cancel_late_client' : 'cancel_late_pro') : '');
}
export function askRefuse(r) { reasonSheet('refuse', r, REFUSE); }

export const sharedForms = {
  reason(fd, form) {
    const r = request(form.dataset.id); if (!r) return close();
    const kind = form.dataset.kind;
    const label = t('rs_' + fd.get('reason')) + (String(fd.get('detail') || '').trim() ? ' — ' + String(fd.get('detail')).trim() : '');
    if (kind === 'refuse') {
      r.refuseReason = label;
      setStatus(r, 'refused');
      addMessage(r.id, r.clientId, r.artisanId, t('quote_refused_msg') + ' (' + label + ')');
      save().then(() => notifyEvent('quote_refused', r.id));
    } else {
      r.cancelReason = label; r.cancelledBy = db.uid;
      setStatus(r, 'cancelled');
      const other = db.uid === r.clientId ? r.artisanId : r.clientId;
      if (other) addMessage(r.id, db.uid, other, t('cancel_msg', { reason: label }));
      save().then(() => notifyEvent('cancelled', r.id));
      toast(t('request_cancelled'));
    }
    close();
  },
};

// Questionnaire de fin de mission (une fois par demande et par personne)
export function surveyCard(r, role) {
  if (!r || r.status !== 'closed' || myFeedback(r.id)) return '';
  const S = r._sv || (r._sv = { nps: null });
  return `<form class="card" data-form="survey" data-id="${r.id}" data-role="${role}" style="gap:10px">
    <b>${t('survey_title')}</b>
    <span class="small">${t('survey_nps')}</span>
    <div class="nps">${Array.from({ length: 11 }, (_, n) => `<button type="button" class="${S.nps === n ? 'on' : ''}" data-act="sv-nps" data-v="${n}" data-id="${r.id}">${n}</button>`).join('')}</div>
    <div class="row between xs muted"><span>${t('survey_low')}</span><span>${t('survey_high')}</span></div>
    <label class="field"><span class="small">${t(role === 'client' ? 'survey_text_client' : 'survey_text_pro')}</span><textarea class="input" name="text" style="min-height:60px">${esc(S.text || '')}</textarea></label>
    <button class="btn sm" ${S.nps == null ? 'disabled' : ''}>${t('survey_send')}</button>
  </form>`;
}
export const sharedActions = {
  'sv-nps'(el) {
    const r = request(el.dataset.id);
    const ta = document.querySelector(`form[data-form="survey"][data-id="${r.id}"] textarea`);
    r._sv = { nps: Number(el.dataset.v), text: ta ? ta.value : '' };
    rerender();
  },
};
sharedForms.survey = async (fd, form) => {
  const r = request(form.dataset.id);
  const btn = form.querySelector('button:not([type])'); if (btn) btn.disabled = true;
  const err = await sendFeedback(r.id, form.dataset.role, r._sv?.nps ?? null, String(fd.get('text') || '').trim());
  if (err) { if (btn) btn.disabled = false; return toast(t('server_error')); }
  delete r._sv; toast(t('survey_thanks')); rerender();
};
