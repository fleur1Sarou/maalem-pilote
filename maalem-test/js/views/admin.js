// Back-office : validation des artisans (CNIE + selfie), commandes, commissions, réglages
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { esc, money, toast, now } from '../util.js';
import { db, save, user, artisan, fullName, shortName, quoteTotal, deleteUser, category, removeAd, newId, COMMISSION, BLOCK_LIMIT, DEPOSIT, callFunction, reloadAll, KYC_ENABLED, exportAll } from '../store.js';
import { EVENTS, evName, setPreview, playEffect, previewId } from '../events.js';
import { readImage } from '../util.js';
import { brand, catName, statusBadge, problemName, sheet, close, fmtDate, langBtn, logo } from '../ui.js';
import { go, query, rerender } from '../router.js';

// Résultat de la vérification d'identité par IA (Didit)
function kycBadge(a) {
  const s = a.cni?.kycStatus;
  if (!s) return `<span class="badge gray">${t('kyc_none')}</span>`;
  const cls = s === 'Approved' ? '' : s === 'Declined' ? 'red' : 'amber';
  return `<span class="badge ${cls}">${esc(t('kycs_' + s.toLowerCase().replace(/\s+/g, '_')) || s)}</span>`;
}
function kycDetails(a) {
  const k = a.cni?.kyc; if (!k) return '';
  const row = (l, v) => v == null || v === '' ? '' : `<div class="kv xs"><span>${l}</span><span>${esc(String(v))}</span></div>`;
  return row(t('kyc_name_read'), [k.first_name, k.last_name].filter(Boolean).join(' ')) + row(t('kyc_doc_read'), k.document_number)
    + row(t('kyc_face'), k.face_match_status ? `${k.face_match_status}${k.face_match_score != null ? ' · ' + Math.round(k.face_match_score) + ' %' : ''}` : null)
    + row(t('kyc_live'), k.liveness_status) + row(t('kyc_date'), k.checked_at ? k.checked_at.slice(0, 16).replace('T', ' ') : null);
}
const ago = at => {
  const m = Math.round((now() - at) / 60000);
  if (m < 60) return t('min_ago', { n: Math.max(1, m) });
  const h = Math.round(m / 60);
  return h < 24 ? t('h_ago', { n: h }) : fmtDate(at);
};

export function admin() {
  const s = query().get('s') || 'dash';
  const pending = db.artisans.filter(a => a.status === 'pending');
  const nav = [['dash', t('adm_dashboard')], ['pilot', t('adm_pilot')], ['pros', t('adm_pros'), pending.length], ['users', t('adm_users')], ['ads', t('adm_ads')], ['orders', t('adm_orders')], ['money', t('adm_money')], ['settings', t('adm_settings')]];
  let main = '';
  if (s === 'dash') main = dash(pending);
  else if (s === 'pilot') main = pilotView();
  else if (s === 'pros') main = pros();
  else if (s === 'orders') main = `<h1 style="font-size:28px">${t('adm_orders')}</h1>${ordersTable(db.requests.slice().sort((a, b) => b.createdAt - a.createdAt))}`;
  else if (s === 'money') main = moneyView();
  else if (s === 'users') main = usersView();
  else if (s === 'ads') main = adsView();
  else main = settings();
  return { wide: true, html: `<div class="admin">
    <aside>
      <div class="brand" style="color:#fff;margin:0 6px 18px">${logo(34)}<b style="font-size:20px">maalem</b><span class="badge amber" style="margin-inline-start:4px">admin</span></div>
      ${nav.map(([k, label, n]) => `<a href="#/admin?s=${k}" class="${s === k ? 'on' : ''}">${label}${n ? `<span class="badge amber">${n}</span>` : ''}</a>`).join('')}
      <div style="flex:1"></div>
      <a href="#" data-act="logout">${t('logout')}</a>
    </aside>
    <main>${main}</main></div>` };
}

function dash(pending) {
  const today = db.requests.filter(r => now() - r.createdAt < 86400000);
  const closed = db.requests.filter(r => r.status === 'closed');
  const volume = closed.reduce((s, r) => s + quoteTotal(r.quote), 0);
  const online = db.artisans.filter(a => a.status === 'approved' && a.online).length;
  const approved = db.artisans.filter(a => a.status === 'approved').length;
  const due = db.artisans.reduce((s, a) => s + a.commissionDue, 0);
  const rated = db.reviews; const avg = rated.length ? rated.reduce((s, r) => s + r.stars, 0) / rated.length : 0;
  const k = (label, value, sub) => `<div class="kpi"><span class="small muted">${label}</span><b>${value}</b><span class="xs muted">${sub}</span></div>`;
  return `<div class="row between" style="flex-wrap:wrap"><div><span class="small muted">${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</span><h1 style="font-size:28px">${t('adm_dashboard')}</h1></div><span class="badge">${t('live_data')}</span></div>
    <div class="kpis">
      ${k(t('k_orders_today'), today.length, t('k_total', { n: db.requests.length }))}
      ${k(t('k_volume'), money(volume), t('k_closed', { n: closed.length }))}
      ${k(t('k_commissions'), money(volume * COMMISSION), t('k_to_collect', { amount: money(due) }))}
      ${k(t('k_online'), online, t('k_validated', { n: approved }))}
      ${k(t('k_rating'), '★ ' + avg.toFixed(1).replace('.', ','), t('k_reviews', { n: rated.length }))}
    </div>
    <div class="section-title">${t('files_to_check')}<span class="small muted" style="font-weight:400">${t('compare_selfie')}</span></div>
    ${pending.length ? prosTable(pending) : `<div class="card small muted">${t('no_pending')}</div>`}
    <div class="section-title">${t('orders_running')}</div>
    ${ordersTable(db.requests.filter(r => !['closed', 'cancelled', 'refused'].includes(r.status)))}`;
}

function aiBadges(a) {
  if (!a.cni) return `<span class="badge gray">—</span>`;
  return `<span class="badge ${a.cni.recto && a.cni.verso && a.cni.selfie ? '' : 'red'}">${a.cni.recto && a.cni.verso && a.cni.selfie ? t('photos_ok') : t('photos_missing')}</span> <span class="badge soft-amber">${t('manual_check')}</span>`;
}
function prosTable(list) {
  return `<div class="table-wrap"><table><thead><tr><th>${t('artisan')}</th><th>${t('trade')}</th><th>${t('ai_check')}</th><th>${t('received')}</th><th>${t('decision')}</th></tr></thead><tbody>
    ${list.map(a => { const u = user(a.userId); return `<tr><td><b>${esc(fullName(u))}</b><br><span class="xs muted">${esc(a.zones[0] || '')}, ${esc(u.city || '')}</span></td><td>${a.trades.map(catName).join(', ')}</td><td>${KYC_ENABLED ? kycBadge(a) : aiBadges(a)}</td><td class="muted">${ago(a.createdAt)}</td>
      <td><div class="row" style="gap:6px"><button class="btn sm ghost" data-act="view-file" data-id="${a.userId}">${t('see_file')}</button>${a.status === 'pending' ? `<button class="btn sm" data-act="approve" data-id="${a.userId}">${t('validate')}</button>` : statusPro(a)}</div></td></tr>`; }).join('')}
  </tbody></table></div>`;
}
const statusPro = a => `<span class="badge ${a.status === 'approved' ? '' : a.status === 'pending' ? 'soft-amber' : 'red'}">${t('ps_' + a.status)}</span>`;

function pros() {
  const f = query().get('f') || 'all';
  const list = db.artisans.filter(a => f === 'all' || a.status === f).sort((a, b) => b.createdAt - a.createdAt);
  return `<h1 style="font-size:28px">${t('adm_pros')}</h1>
    <div class="chips">${['all', 'pending', 'approved', 'rejected', 'suspended'].map(k => `<a class="chip ${f === k ? 'on' : ''}" href="#/admin?s=pros&f=${k}" style="text-decoration:none">${k === 'all' ? t('all') : t('ps_' + k)}</a>`).join('')}</div>
    ${list.length ? prosTable(list) : `<div class="card small muted">${t('none')}</div>`}`;
}

function ordersTable(list) {
  if (!list.length) return `<div class="card small muted">${t('none')}</div>`;
  return `<div class="table-wrap"><table><thead><tr><th>N°</th><th>${t('service')}</th><th>${t('client')}</th><th>${t('artisan')}</th><th>${t('status')}</th><th style="text-align:end">${t('amount')}</th></tr></thead><tbody>
    ${list.map(r => { const c = user(r.clientId); const a = r.artisanId ? user(r.artisanId) : null; return `<tr><td><b>${r.id}</b><br><span class="xs muted">${fmtDate(r.createdAt)}</span></td><td>${catName(r.category)}${r.problems[0] ? ' · ' + problemName(r.problems[0]) : ''}</td><td>${esc(shortName(c))}</td><td>${a ? esc(shortName(a)) : '—'}</td><td>${statusBadge(r.status)}</td><td style="text-align:end">${r.quote ? money(quoteTotal(r.quote)) : '—'}</td></tr>`; }).join('')}
  </tbody></table></div>`;
}

function moneyView() {
  const list = db.artisans.filter(a => a.status === 'approved').sort((a, b) => b.commissionDue - a.commissionDue);
  return `<h1 style="font-size:28px">${t('adm_money')}</h1><p class="muted">${t('money_help')}</p>
    <div class="table-wrap"><table><thead><tr><th>${t('artisan')}</th><th>${t('missions')}</th><th>${t('this_week')}</th><th>${t('commission_due')}</th><th></th></tr></thead><tbody>
    ${list.map(a => { const u = user(a.userId); return `<tr><td><b>${esc(fullName(u))}</b></td><td>${a.missions}</td><td>${money(a.earningsWeek)}</td><td><b style="color:${a.commissionDue >= BLOCK_LIMIT ? 'var(--red)' : 'inherit'}">${money(a.commissionDue)}</b>${a.commissionDue >= BLOCK_LIMIT ? ` <span class="badge red">${t('blocked')}</span>` : ''}</td><td>${a.commissionDue ? `<button class="btn sm ghost" data-act="mark-paid" data-id="${a.userId}">${t('mark_paid')}</button>` : ''}</td></tr>`; }).join('')}
    </tbody></table></div>`;
}

// ---------- Suivi du test de 30 jours ----------
function pilotView() {
  const R = db.requests;
  const at = (r, st) => r.timeline.find(x => x.s === st)?.at;
  const pct = (a, b) => (b ? Math.round(a * 100 / b) + ' %' : '—');
  const median = arr => { if (!arr.length) return null; const v = arr.slice().sort((x, y) => x - y); return v[Math.floor(v.length / 2)]; };
  const mins = m => (m == null ? '—' : m < 60 ? Math.round(m) + ' min' : (m / 60).toFixed(1).replace('.', ',') + ' h');
  const withPro = R.filter(r => r.artisanId);
  const quoted = R.filter(r => r.timeline.some(x => x.s === 'quote'));
  const agreed = R.filter(r => r.timeline.some(x => x.s === 'confirmed'));
  const refused = R.filter(r => r.status === 'refused');
  const cancelled = R.filter(r => r.status === 'cancelled');
  const closed = R.filter(r => r.status === 'closed');
  const tAccept = median(withPro.map(r => at(r, 'assigned')).map((a, i) => a ? (a - withPro[i].createdAt) / 60000 : null).filter(v => v != null));
  const tQuote = median(quoted.map(r => (at(r, 'quote') && at(r, 'assigned')) ? (at(r, 'quote') - at(r, 'assigned')) / 60000 : null).filter(v => v != null));
  const volume = closed.reduce((s2, r) => s2 + quoteTotal(r.quote), 0);
  const stars = db.reviews.length ? (db.reviews.reduce((s2, r) => s2 + r.stars, 0) / db.reviews.length).toFixed(1).replace('.', ',') : '—';
  const nps = role => { const f = db.feedback.filter(x => x.role === role && x.nps != null); if (!f.length) return '—'; const p = f.filter(x => x.nps >= 9).length, d = f.filter(x => x.nps <= 6).length; return Math.round((p - d) * 100 / f.length) + ` (${f.length})`; };
  const count = list => Object.entries(list.reduce((m, x) => { const k = x.split(' — ')[0]; m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const reasons = (title, list) => `<div class="card"><b>${title}</b>${list.length ? count(list).map(([k, n]) => `<div class="kv small"><span>${esc(k)}</span><b>${n}</b></div>`).join('') : `<span class="small muted">${t('none_yet')}</span>`}</div>`;
  const k = (label, value, sub) => `<div class="kpi"><span class="small muted">${label}</span><b>${value}</b><span class="xs muted">${sub || ''}</span></div>`;
  const pros = db.artisans;
  const fb = db.feedback.slice().sort((a, b) => b.at - a.at).slice(0, 30);
  return `<div class="row between"><h1 style="font-size:28px">${t('adm_pilot')}</h1><button class="btn sm" data-act="export-all">${icon('file', 16)} ${t('export_backup')}</button></div>
    <p class="muted small">${t('pilot_intro')}</p>
    <div class="kpis">
      ${k(t('pk_requests'), R.length, t('pk_requests_sub', { n: R.filter(r => Date.now() - r.createdAt < 7 * 864e5).length }))}
      ${k(t('pk_found'), pct(withPro.length, R.length), t('pk_found_sub', { t: mins(tAccept) }))}
      ${k(t('pk_quote_time'), mins(tQuote), t('pk_quote_time_sub'))}
      ${k(t('pk_accept'), pct(agreed.length, quoted.length), t('pk_accept_sub', { a: agreed.length, q: quoted.length }))}
      ${k(t('pk_closed'), closed.length, money(volume))}
      ${k(t('pk_cancel'), pct(cancelled.length, R.length), t('pk_cancel_sub', { c: cancelled.length, r: refused.length }))}
      ${k(t('pk_stars'), stars, t('pk_stars_sub', { n: db.reviews.length }))}
      ${k(t('pk_nps_client'), nps('client'), t('pk_nps_sub'))}
      ${k(t('pk_nps_pro'), nps('artisan'), t('pk_nps_sub'))}
      ${k(t('pk_pros'), pros.filter(a => a.status === 'approved').length, t('pk_pros_sub', { p: pros.filter(a => a.status === 'pending').length, o: pros.filter(a => a.status === 'approved' && a.online).length }))}
      ${k(t('pk_clients'), db.users.filter(u => u.role === 'client').length, '')}
    </div>
    <div class="grid2" style="align-items:start">
      ${reasons(t('refuse_reasons'), refused.map(r => r.refuseReason).filter(Boolean))}
      ${reasons(t('cancel_reasons'), cancelled.map(r => r.cancelReason).filter(Boolean))}
    </div>
    <div class="card"><b>${t('last_feedback')}</b>
      ${fb.length ? fb.map(f => { const u = user(f.userId); return `<div class="kv small" style="align-items:flex-start;gap:12px"><span><b>${esc(u ? fullName(u) : '—')}</b> · ${t(f.role === 'client' ? 'client' : 'artisan')}${f.text ? `<br>« ${esc(f.text)} »` : ''}</span><span class="badge ${f.nps >= 9 ? '' : f.nps <= 6 ? 'red' : 'amber'}">${f.nps ?? '—'}/10</span></div>`; }).join('') : `<span class="small muted">${t('none_yet')}</span>`}
    </div>`;
}

function settings() {
  return `<h1 style="font-size:28px">${t('adm_settings')}</h1>
    <div class="card" style="max-width:640px"><b>${t('export_title')}</b><p class="small muted">${t('export_help')}</p>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="export" data-v="requests">${t('export_requests')}</button><button class="btn sm ghost" data-act="export" data-v="users">${t('export_users')}</button><button class="btn sm ghost" data-act="export" data-v="reviews">${t('export_reviews')}</button></div></div>
    <div class="card" style="max-width:640px"><b>${t('fees')}</b><div class="kv"><span>${t('commission_each')}</span><span>${Math.round(COMMISSION * 100)} %</span></div><div class="kv"><span>${t('deposit')}</span><span>${Math.round(DEPOSIT * 100)} %</span></div><div class="kv"><span>${t('diag_fee')}</span><span>${t('free')}</span></div><div class="kv"><span>${t('kyc_title')}</span><span>${KYC_ENABLED ? t('on') : t('off')}</span></div><div class="kv"><span>${t('block_limit')}</span><span>${BLOCK_LIMIT} MAD</span></div></div>
    <div class="card" style="max-width:640px"><b>${t('events_title')}</b><p class="small muted">${t('events_help')}</p>
      <div class="chips">${EVENTS.map(e => `<button class="chip ${previewId() === e.id ? 'on' : ''}" data-act="preview-event" data-v="${e.id}">${esc(evName(e))}</button>`).join('')}</div>
      ${previewId() ? `<button class="btn sm ghost" data-act="preview-event" data-v="" style="align-self:flex-start">${t('events_stop')}</button>` : ''}</div>
    <div class="card" style="max-width:640px"><b>${t('reset_data')}</b><p class="small muted">${t('reset_help_sql')}</p></div>`;
}

let AD = { photo: null };
function adsView() {
  const colors = ['#0E5A4A', '#9A6412', '#1F4E79', '#8E1F3F', '#5B2A6E', '#1B1F1D'];
  return `<h1 style="font-size:28px">${t('adm_ads')}</h1><p class="muted">${t('ads_help')}</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px">
    ${db.ads.map(a => `<div class="card" style="gap:10px">
      <div class="ad" style="background:${esc(a.color)};min-height:96px"><div class="ad-text"><b>${esc(a.title)}</b>${a.body ? `<span>${esc(a.body)}</span>` : ''}</div>${a.image ? `<div class="ad-img" style="background-image:url('${a.image}')"></div>` : ''}</div>
      <div class="small muted" style="word-break:break-all">${a.link ? esc(a.link) : t('no_link')}</div>
      <div class="row" style="gap:8px"><button class="btn sm ghost" data-act="ad-toggle" data-id="${a.id}">${a.active ? t('ad_hide') : t('ad_show')}</button><button class="btn sm red" data-act="ad-del" data-id="${a.id}">${icon('trash', 15)} ${t('delete')}</button>${a.active ? `<span class="badge">${t('ad_live')}</span>` : `<span class="badge gray">${t('ad_hidden')}</span>`}</div></div>`).join('') || `<div class="card small muted">${t('no_ads')}</div>`}
    </div>
    <form class="card" data-form="ad" style="max-width:640px">
      <b>${t('ad_new')}</b>
      <label class="field"><span>${t('ad_title')}</span><input class="input" name="title" required maxlength="60" placeholder="${t('ad_title_ph')}"></label>
      <label class="field"><span>${t('ad_body')}</span><input class="input" name="body" maxlength="120" placeholder="${t('ad_body_ph')}"></label>
      <label class="field"><span>${t('ad_link')}</span><input class="input" name="link" placeholder="https://… ou #/cat/plomberie"></label>
      <div class="field"><span>${t('ad_color')}</span><div class="chips">${colors.map((c, i) => `<label style="cursor:pointer"><input type="radio" name="color" value="${c}" ${i ? '' : 'checked'} style="position:absolute;opacity:0"><span class="chip" style="background:${c};border-color:${c};width:40px;padding:0"></span></label>`).join('')}</div></div>
      <label class="upload ${AD.photo ? 'done img' : ''}" style="min-height:100px;${AD.photo ? `background-image:url('${AD.photo}')` : ''}">${icon(AD.photo ? 'check' : 'image', 22)}<span>${AD.photo ? t('photo_added') : t('add_photo_opt')}</span><input type="file" accept="image/*" data-ad-photo></label>
      <button class="btn">${t('publish')}</button>
    </form>`;
}

function usersView() {
  const list = db.users.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const n = r => db.requests.filter(x => x.clientId === r.id || x.artisanId === r.id).length;
  return `<h1 style="font-size:28px">${t('adm_users')}</h1><p class="muted">${t('users_help', { n: list.length })}</p>
    <div class="table-wrap"><table><thead><tr><th>${t('name')}</th><th>${t('role')}</th><th>${t('phone')}</th><th>${t('quarter')}</th><th>${t('tab_requests')}</th><th>${t('registered')}</th><th></th></tr></thead><tbody>
    ${list.map(u => `<tr><td><b>${esc(fullName(u))}</b></td><td>${t('role_' + u.role)}</td><td dir="ltr">+212 ${esc(u.phone)}</td><td>${esc(u.quarter || '—')}</td><td>${n(u)}</td><td class="muted">${u.createdAt ? fmtDate(u.createdAt) : '—'}</td>
      <td>${u.id === db.uid ? '' : `<button class="btn sm red" data-act="del-user" data-id="${u.id}">${icon('trash', 15)} ${t('delete')}</button>`}</td></tr>`).join('')}
    </tbody></table></div>`;
}

function csv(rows) {
  const cell = v => { const s = v == null ? '' : String(v); return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return '\ufeff' + rows.map(r => r.map(cell).join(';')).join('\n');
}
function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const d = at => at ? new Date(at).toISOString().replace('T', ' ').slice(0, 16) : '';
const stepAt = (r, s) => d([...r.timeline].reverse().find(e => e.s === s)?.at);

export const actions = {
  async 'export-all'(el) {
    el.disabled = true; el.textContent = t('exporting');
    try {
      const data = await exportAll();
      const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = `maalem-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast(t('export_done'));
    } catch { toast(t('server_error')); }
    rerender();
  },
  'view-file'(el) {
    const a = artisan(el.dataset.id); const u = user(a.userId);
    const img = (src, label) => `<div class="col" style="gap:4px"><span class="xs muted">${label}</span>${src ? `<img src="${src}" alt="${label}" style="border-radius:10px;width:100%;aspect-ratio:1.6;object-fit:cover;background:#eee">` : `<div class="card small muted">—</div>`}</div>`;
    if (!a.cni) a.cni = { number: '—', expiry: '—' };
    sheet(`<div class="row between"><h2 style="font-size:20px">${esc(fullName(u))}</h2>${statusPro(a)}</div>
      <div class="small muted">${a.trades.map(catName).join(', ')} · ${a.zones.map(esc).join(', ')} · +212 ${esc(u.phone)}</div>
      <div class="card" style="gap:6px"><div class="kv"><span>${t('cni_number')}</span><b>${esc(a.cni.number)}</b></div><div class="kv"><span>${t('cni_expiry')}</span><span>${esc(a.cni.expiry)}</span></div><div class="kv"><span>${t('ai_check')}</span><span>${kycBadge(a)}</span></div>${kycDetails(a)}</div>
      ${KYC_ENABLED ? `<button class="btn sm ghost" data-act="kyc-recheck" data-id="${a.userId}" style="align-self:flex-start">${icon('shield', 16)} ${t('kyc_recheck')}</button>` : ''}
      <div class="grid2">${img(u.photo, t('profile_photo'))}${img(a.cni.recto, t('recto'))}${img(a.cni.verso, t('verso'))}${img(a.cni.selfie, t('selfie'))}</div>
      ${a.bio ? `<p class="small">${esc(a.bio)}</p>` : ''}
      <div class="row" style="gap:8px">${a.status !== 'approved' ? `<button class="btn" style="flex:1" data-act="approve" data-id="${a.userId}">${t('validate')}</button>` : `<button class="btn ghost" style="flex:1" data-act="suspend" data-id="${a.userId}">${t('suspend')}</button>`}
      ${a.status === 'pending' ? `<button class="btn red" style="flex:1" data-act="reject" data-id="${a.userId}">${t('refuse')}</button>` : ''}</div>
      <button class="link small" data-act="del-user" data-id="${a.userId}" style="color:var(--red);align-self:flex-start">${t('delete_account')}</button>`);
  },
  async 'kyc-recheck'(el) {
    el.disabled = true;
    const r = await callFunction('kyc-check', { uid: el.dataset.id });
    el.disabled = false;
    if (r.error) return toast(r.error === 'not_configured' ? t('kyc_not_ready') : t('kyc_error'), 5000);
    await reloadAll(); close(); toast(t('kyc_status_is', { s: r.status })); rerender();
  },
  approve(el) { const a = artisan(el.dataset.id); a.status = 'approved'; a.online = true; save(); close(); toast(t('pro_validated')); },
  reject(el) {
    const reason = prompt(t('reject_reason'), t('reject_default'));
    if (reason === null) return;
    const a = artisan(el.dataset.id); a.status = 'rejected'; a.rejectReason = reason; save(); close(); toast(t('pro_rejected'));
  },
  suspend(el) { const a = artisan(el.dataset.id); a.status = 'suspended'; a.online = false; save(); close(); toast(t('pro_suspended')); },
  'mark-paid'(el) { const a = artisan(el.dataset.id); a.commissionSettled = (a.commissionSettled || 0) + a.commissionDue; a.commissionDue = 0; save(); toast(t('settled')); },
  'preview-event'(el) {
    setPreview(el.dataset.v || null);
    const e = EVENTS.find(x => x.id === el.dataset.v);
    if (e) { playEffect(e, true); toast(t('events_preview_on', { name: evName(e) }), 5000); }
    rerender();
  },
  'ad-toggle'(el) { const a = db.ads.find(x => x.id === el.dataset.id); a.active = !a.active; save(); },
  'ad-del'(el) { if (confirm(t('confirm_remove'))) removeAd(el.dataset.id); },
  'del-user'(el) {
    const u = user(el.dataset.id);
    if (confirm(t('confirm_delete_user', { name: fullName(u) }))) { deleteUser(u.id); toast(t('user_deleted')); }
  },
  export(el) {
    const day = new Date().toISOString().slice(0, 10);
    if (el.dataset.v === 'requests') {
      download(`maalem-demandes-${day}.csv`, csv([
        ['id', 'service', 'probleme', 'statut', 'client', 'quartier_client', 'artisan', 'cree_le', 'accepte_le', 'en_route_le', 'arrive_le', 'devis_le', 'acompte_le', 'termine_le', 'cloture_le', 'devis_total', 'acompte', 'solde', 'paiement', 'note', 'pourboire'],
        ...db.requests.map(r => { const c = user(r.clientId); return [r.id, r.category, r.problems.join(' '), r.status, fullName(c), c.quarter, r.artisanId ? fullName(user(r.artisanId)) : '', d(r.createdAt), stepAt(r, 'assigned'), stepAt(r, 'enroute'), stepAt(r, 'arrived'), stepAt(r, 'quote'), stepAt(r, 'working'), stepAt(r, 'done'), stepAt(r, 'closed'), quoteTotal(r.quote) || '', r.deposit, r.paidRest, r.payMethod || '', r.review?.stars || '', r.review?.tip || '']; }),
      ]));
    } else if (el.dataset.v === 'users') {
      download(`maalem-utilisateurs-${day}.csv`, csv([
        ['prenom', 'nom', 'role', 'telephone', 'ville', 'quartier', 'inscrit_le', 'statut_artisan', 'metiers', 'zones'],
        ...db.users.map(u => { const a = artisan(u.id); return [u.firstName, u.lastName, u.role, '+212' + u.phone, u.city, u.quarter, d(u.createdAt), a?.status || '', a?.trades.join(' ') || '', a?.zones.join(' ') || '']; }),
      ]));
    } else {
      download(`maalem-avis-${day}.csv`, csv([
        ['demande', 'artisan', 'client', 'note', 'points_forts', 'commentaire', 'pourboire', 'date'],
        ...db.reviews.map(r => [r.req, fullName(user(r.artisanId)), r.clientName, r.stars, r.tags.join(' '), r.text, r.tip, d(r.at)]),
      ]));
    }
  },
};

export const forms = {
  ad(fd, form) {
    const title = String(fd.get('title') || '').trim();
    if (!title) return toast(t('fill_required'));
    db.ads.push({ id: newId(), title, body: String(fd.get('body') || '').trim(), link: String(fd.get('link') || '').trim(), color: fd.get('color') || '#0E5A4A', image: AD.photo, active: true, sort: db.ads.length });
    AD = { photo: null }; form.reset(); save(); toast(t('ad_published'));
  },
};
document.addEventListener('change', async e => {
  if (!e.target.matches?.('[data-ad-photo]')) return;
  const f = e.target.files?.[0]; if (!f) return;
  try { AD.photo = await readImage(f, 900); rerender(); } catch { toast(t('photo_error')); }
});
