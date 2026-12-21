// Espace artisan : tableau de bord, nouvelles demandes, missions, devis, gains, prestations
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { esc, money, toast, readImage, uid, now } from '../util.js';
import {
  db, save, me, user, artisan, request, shortName, fullName, category, ZONES, CATEGORIES,
  setStatus, addMessage, makeQuote, quoteTotal, livePos, etaMin, unreadFor, COMMISSION, BLOCK_LIMIT,
  acceptRequest, declineRequest, removeService, newId, posOfArtisan, zonePos, slotFits, setPassword, notifyEvent,
} from '../store.js';
import { topbar, tabbar, avatar, catName, catIcon, problemName, slotName, statusBadge, timeline, empty, sheet, close, langBtn, fmtDate, fmtTime } from '../ui.js';
import { mountMap } from '../map.js';
import { helpCard, cashNote, askCancel, surveyCard } from './shared.js';
import { go, rerender, query } from '../router.js';

const A = () => artisan(db.session.userId);
const LIVE = ['assigned', 'quote', 'confirmed', 'enroute', 'arrived', 'working', 'done'];
const mine = () => db.requests.filter(r => r.artisanId === db.session.userId).sort((a, b) => b.createdAt - a.createdAt);
export const incoming = () => {
  const a = A();
  if (!a?.online || a.commissionDue >= BLOCK_LIMIT) return [];
  const p0 = posOfArtisan(a);
  const near = r => !r.pos || Math.hypot((p0[0] - r.pos[0]) * 111, (p0[1] - r.pos[1]) * 92) <= (a.radiusKm || 15);
  return db.requests.filter(r => r.status === 'searching' && a.trades.includes(r.category) && !(r.declined || []).includes(a.userId)
    && (r.targetId === a.userId || (!r.targetId && near(r) && slotFits(a.avail, a.urgent, r.slot))));
};

export function dashboard() {
  const a = A(); const u = me();
  const current = mine().find(r => LIVE.includes(r.status));
  const inc = incoming();
  const done = mine().filter(r => r.status === 'closed').slice(0, 4);
  const limit = BLOCK_LIMIT;
  return { html: `<div class="screen">
    <div class="hero">
      <div class="row between"><div><div class="small" style="opacity:.8">${t('pro_space')}</div><h2 style="font-size:24px">${t('hello', { name: esc(u.firstName) })}</h2></div>
        <button class="row" data-act="toggle-online" style="background:#fff;color:${a.online ? 'var(--g)' : 'var(--muted)'};border-radius:22px;padding:8px 14px;font-weight:700;gap:6px" role="switch" aria-checked="${a.online}">
          <span style="width:9px;height:9px;border-radius:50%;background:${a.online ? '#1FA463' : '#B0B5B2'}"></span>${a.online ? t('online') : t('offline')}</button></div>
      <div class="grid2">
        <div style="background:rgba(255,255,255,.1);border-radius:14px;padding:12px 14px"><div class="small" style="opacity:.8">${t('earned_today')}</div><b style="font-size:24px;font-family:var(--display)">${money(a.earningsToday)}</b></div>
        <div style="background:rgba(255,255,255,.1);border-radius:14px;padding:12px 14px"><div class="small" style="opacity:.8">${t('this_week')}</div><b style="font-size:24px;font-family:var(--display)">${money(a.earningsWeek)}</b></div>
      </div>
    </div>
    <div class="scroll tight">
      ${!a.online ? `<div class="card amber small row">${icon('bell', 18)}<span>${t('offline_hint')}</span></div>` : ''}
      ${a.commissionDue >= limit ? `<div class="card small row" style="background:var(--red-soft);border-color:#E9C5BD;color:var(--red)">${icon('alert', 18)}<span>${t('blocked_hint', { limit: money(limit) })}</span></div>` : ''}
      ${a.online ? `<div class="card soft small row top">${icon('bell', 18)}<span>${t('keep_open')}</span></div>` : ''}
      ${inc.map(r => `<a class="card tap" href="#/pro/request/${r.id}" style="text-decoration:none;color:inherit;border:2px solid var(--a)">
        <div class="row between"><span class="badge amber">${t('new_request_badge')}</span><span class="small muted">${fmtTime(r.createdAt)}</span></div>
        <div class="row">${catIcon(r.category, 24)}<div class="grow"><b>${catName(r.category)}${r.problems[0] ? ' · ' + problemName(r.problems[0]) : ''}</b><div class="small muted">${esc(r.address.split(',').slice(-2).join(',').trim())}${r.slot ? ' · ' + slotName(r.slot) : ''}</div></div>${icon('next', 20, 'class="flip"')}</div></a>`).join('')}
      ${current ? `<div class="card" style="border:2px solid var(--g)">
        <div class="row between"><span class="label" style="color:var(--g)">${t('current_mission')}</span>${statusBadge(current.status)}</div>
        <b style="font-size:17px">${catName(current.category)}${current.problems[0] ? ' · ' + problemName(current.problems[0]) : ''}</b>
        <div class="small muted">${esc(current.address)}</div>
        <a class="btn sm" href="#/pro/mission/${current.id}">${t('open_mission')}</a></div>` : (!inc.length && a.online ? `<div class="card center small muted" style="padding:22px">${icon('clock', 30)}<span>${t('waiting_requests')}</span></div>` : '')}
      <div class="card">
        <div class="row between"><b>${t('commission_due')}</b><b style="font-size:20px">${money(a.commissionDue)}</b></div>
        <div style="height:8px;border-radius:4px;background:var(--line);overflow:hidden"><div style="height:100%;width:${Math.min(100, a.commissionDue / limit * 100)}%;background:var(--a)"></div></div>
        <p class="xs muted">${t('commission_help', { limit: money(limit) })}</p>
        ${a.commissionDue ? `<button class="btn ghost sm" data-act="settle">${t('settle')}</button>` : ''}
      </div>
      <div class="grid2" style="grid-template-columns:repeat(3,1fr)">
        <div class="card center" style="gap:2px;padding:12px"><b style="font-size:20px">★ ${a.rating ? (a.rating ? a.rating.toFixed(1).replace('.', ',') : t('new_maalem')) : '—'}</b><span class="xs muted">${t('rating')}</span></div>
        <div class="card center" style="gap:2px;padding:12px"><b style="font-size:20px">${a.accepted} %</b><span class="xs muted">${t('accepted')}</span></div>
        <div class="card center" style="gap:2px;padding:12px"><b style="font-size:20px">${a.missions}</b><span class="xs muted">${t('missions')}</span></div>
      </div>
      <a class="list-item" href="#/pro/services">${icon('briefcase', 22, 'style="color:var(--g)"')}<div class="grow"><b>${t('my_services')}</b><div class="small muted">${t('n_services', { n: (a.services || []).length })}</div></div>${icon('next', 18, 'class="flip"')}</a>
      <a class="list-item" href="#/pro/messages">${icon('chat', 22, 'style="color:var(--g)"')}<div class="grow"><b>${t('tab_messages')}</b></div>${unreadFor(a.userId) ? `<span class="badge amber">${unreadFor(a.userId)}</span>` : ''}${icon('next', 18, 'class="flip"')}</a>
      ${done.length ? `<div class="section-title">${t('last_missions')}</div>${done.map(r => `<a class="list-item" href="#/pro/mission/${r.id}"><div class="grow"><b>${catName(r.category)}${r.problems[0] ? ' · ' + problemName(r.problems[0]) : ''}</b><div class="small muted">${fmtDate(r.createdAt)} · ${r.payMethod === 'cash' ? t('cash') : t('pm_card')}</div></div><b style="color:var(--g)">+ ${money(quoteTotal(r.quote) * (1 - COMMISSION))}</b></a>`).join('')}` : ''}
    </div>${tabbar('artisan', 'pro')}</div>` };
}

export function incomingDetail({ id }) {
  const r = request(id); const a = A();
  if (!r) return go('pro');
  if (r.status !== 'searching') return go('pro/mission/' + id);
  const c = category(r.category);
  const fee = c.catering ? quoteTotal(makeQuote(r)) : 0;
  const started = r._seen || (r._seen = now());
  const left = () => Math.max(0, 60 - Math.floor((now() - started) / 1000));
  const p0 = posOfArtisan(a);
  const dist = Math.round(Math.hypot((p0[0] - r.pos[0]) * 111, (p0[1] - r.pos[1]) * 92) * 10) / 10;
  return { html: `<div class="screen dark">
    <div class="scroll" style="text-align:center">
      <span class="badge amber" style="align-self:center">${t('new_request_badge')}</span>
      <div class="ring"><svg width="130" height="130" viewBox="0 0 130 130"><circle cx="65" cy="65" r="56" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="9"/><circle data-live="ring" cx="65" cy="65" r="56" fill="none" stroke="var(--a)" stroke-width="9" stroke-linecap="round" stroke-dasharray="352" stroke-dashoffset="${352 * (1 - left() / 60)}"/></svg><div><b data-live="left">0:${String(left()).padStart(2, '0')}</b><span class="xs muted">${t('to_answer')}</span></div></div>
      <h2 style="font-size:26px">${c.catering ? esc(r.service?.title || catName(r.category)) : (r.problems.map(problemName).join(', ') || catName(r.category))}</h2>
      <p class="muted">${catName(r.category)}${c.catering ? '' : ' · ' + t('diag_and_quote')}</p>
      <div class="grid2" style="text-align:start">
        <div class="card" style="gap:2px"><span class="xs muted">${t('where')}</span><b>${esc(user(r.clientId)?.quarter || '')} · ${String(dist).replace('.', ',')} km</b><span class="xs muted">${t('exact_after')}</span></div>
        <div class="card" style="gap:2px"><span class="xs muted">${t('when')}</span><b>${r.slot ? slotName(r.slot) : esc(r.date || '')}</b>${r.guests && c.catering ? `<span class="xs muted">${t('n_guests', { n: esc(r.guests) })}</span>` : ''}</div>
      </div>
      ${c.catering ? `<div class="card" style="text-align:start">
        <div class="kv"><span class="muted">${t('order_amount')}</span><span>${money(fee)}</span></div>
        <div class="kv"><span class="muted">${t('commission_pct', { pct: Math.round(COMMISSION * 100) })}</span><span>− ${money(fee * COMMISSION)}</span></div>
        <div class="divider" style="background:rgba(255,255,255,.15)"></div>
        <div class="row between"><b>${t('your_gain')}</b><b style="color:var(--a);font-size:22px">${money(fee * (1 - COMMISSION))}</b></div>
      </div>` : `<div class="card small" style="text-align:start">${t('remote_quote_rule', { pct: Math.round(COMMISSION * 100) })}</div>`}
      ${r.desc ? `<div class="card" style="text-align:start"><span class="label" style="color:rgba(255,255,255,.7)">${t('client_message')}</span><p>« ${esc(r.desc)} »</p>${r.photos.length ? `<div class="photo-row">${r.photos.map(p => `<div class="photo has" style="background-image:url('${p}')"></div>`).join('')}</div>` : ''}</div>` : ''}
    </div>
    <div class="footer-cta" style="background:var(--g-dark);border-color:rgba(255,255,255,.1)"><button class="btn ghost" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.3);flex:0 0 34%" data-act="decline" data-id="${r.id}">${t('refuse')}</button><button class="btn amber" data-act="accept" data-id="${r.id}">${t('accept_request')}</button></div></div>`,
  live(root) {
    const l = left();
    const el = root.querySelector('[data-live="left"]'); if (el) el.textContent = `0:${String(l).padStart(2, '0')}`;
    root.querySelector('[data-live="ring"]')?.setAttribute('stroke-dashoffset', 352 * (1 - l / 60));
    if (l === 0) { toast(t('request_expired')); go('pro'); }
  } };
}

export function mission({ id }) {
  const r = request(id);
  if (!r || r.artisanId !== db.session.userId) return go('pro');
  const c = category(r.category);
  const cu = user(r.clientId);
  const showMap = !c.catering && ['confirmed', 'enroute'].includes(r.status);
  const gmaps = `https://www.google.com/maps/dir/?api=1&destination=${r.pos[0]},${r.pos[1]}`;
  const adjusting = r._adjust && ['arrived', 'working'].includes(r.status);
  const adjustBtn = c.catering ? '' : `<button class="btn ghost" data-act="adjust-quote" data-id="${r.id}">${t('adjust_quote')}</button>`;
  let action = '', block = '';
  switch (r.status) {
    case 'assigned':
      if (c.catering) { block = quoteForm(r, true); action = `<button class="btn" data-act="send-quote" data-id="${r.id}">${t('confirm_booking')}</button>`; }
      else {
        block = `<div class="card amber small row top">${icon('chat', 18)}<span>${t('remote_diag_help')}</span></div>${quoteForm(r)}<button class="link small" data-act="pro-cancel" data-id="${r.id}" style="align-self:flex-start;color:var(--red)">${t('pro_cancel_btn')}</button>`;
        action = `<a class="btn ghost" href="#/chat/${r.id}">${icon('chat', 18)} ${t('message')}</a><button class="btn" data-act="send-quote" data-id="${r.id}">${t('send_quote')}</button>`;
      }
      break;
    case 'quote':
      block = `${r.quote?.revised ? '' : `<button class="link small" data-act="pro-cancel" data-id="${r.id}" style="align-self:flex-start;color:var(--red)">${t('pro_cancel_btn')}</button>`}<div class="card soft center small" style="padding:18px">${icon('clock', 26)}<b>${r.quote?.revised ? t('waiting_revised_answer') : t('waiting_client_answer')}</b><span>${t('quote_total')} : ${money(quoteTotal(r.quote))}</span>${r.quote?.revised ? '' : `<span class="xs">${t('dont_move_yet')}</span>`}</div>`;
      break;
    case 'confirmed':
      block = `<div class="card soft small" style="gap:6px"><b>${icon('check', 16)} ${t('both_agreed_pro')}</b><span>${t(r.payMethod === 'cash' ? 'deposit_cash_pro' : 'deposit_received', { amount: money(r.deposit) })} · ${t('quote_total')} : ${money(quoteTotal(r.quote))}</span></div>
        <button class="link small" data-act="pro-cancel" data-id="${r.id}" style="align-self:flex-start;color:var(--red)">${t('pro_cancel_btn')}</button>`;
      if (c.catering) action = `<button class="btn" data-act="finish" data-id="${r.id}">${t('delivered_btn')}</button>`;
      else action = `<a class="btn ghost" href="${gmaps}" target="_blank" rel="noopener">${icon('nav', 18)} ${t('itinerary')}</a><button class="btn" data-act="on-way" data-id="${r.id}">${t('i_am_on_way')}</button>`;
      break;
    case 'enroute':
      action = `<a class="btn ghost" href="${gmaps}" target="_blank" rel="noopener">${icon('nav', 18)} ${t('itinerary')}</a><button class="btn" data-act="arrived" data-id="${r.id}">${t('i_arrived')}</button>`;
      break;
    case 'arrived':
      if (adjusting) { block = quoteForm(r, false, true); action = `<button class="btn ghost" data-act="adjust-cancel" data-id="${r.id}">${t('cancel')}</button><button class="btn" data-act="send-revised" data-id="${r.id}">${t('send_revised')}</button>`; break; }
      block = `<div class="card small">${t('arrived_check', { total: money(quoteTotal(r.quote)) })}</div>`;
      action = `${adjustBtn}<button class="btn" data-act="start-work" data-id="${r.id}">${t('start_work')}</button>`;
      break;
    case 'working':
      if (adjusting) { block = quoteForm(r, false, true); action = `<button class="btn ghost" data-act="adjust-cancel" data-id="${r.id}">${t('cancel')}</button><button class="btn" data-act="send-revised" data-id="${r.id}">${t('send_revised')}</button>`; break; }
      block = `<div class="card"><b>${t('work_running')}</b><p class="small muted">${t('deposit_received', { amount: money(r.deposit) })} · ${t('quote_total')} : ${money(quoteTotal(r.quote))}</p>
        <label class="upload ${r.after ? 'done img' : ''}" style="${r.after ? `background-image:linear-gradient(rgba(0,0,0,.25),rgba(0,0,0,.25)),url('${r.after}')` : ''}">${icon(r.after ? 'check' : 'camera', 22)}<span>${r.after ? t('after_photo_added') : t('add_after_photo')}</span><input type="file" accept="image/*" capture="environment" data-after="${r.id}"></label></div>`;
      action = `${adjustBtn}<button class="btn" data-act="finish" data-id="${r.id}">${t('work_done_btn')}</button>`;
      break;
    case 'done':
      block = `<div class="card soft center small" style="padding:18px">${icon('wallet', 26)}<b>${t('waiting_payment')}</b><span>${t('left_to_pay')} : ${money(quoteTotal(r.quote) - r.deposit)}</span></div>`;
      break;
    case 'closed': {
      const total = quoteTotal(r.quote);
      block = `<div class="card"><div class="kv"><span>${t('quote_total')}</span><span>${money(total)}</span></div><div class="kv"><span>${t('commission_pct', { pct: Math.round(COMMISSION * 100) })}</span><span>− ${money(total * COMMISSION)}</span></div>${r.review?.tip ? `<div class="kv"><span>${t('tip')}</span><span>+ ${money(r.review.tip)}</span></div>` : ''}<div class="divider"></div><div class="row between"><b>${t('your_gain')}</b><b style="color:var(--g);font-size:20px">${money(total * (1 - COMMISSION) + (r.review?.tip || 0))}</b></div></div>
        ${r.review ? `<div class="card" style="gap:6px"><div class="row between"><b>${t('client_review')}</b><span class="b" style="color:var(--a)">${'★'.repeat(r.review.stars)}</span></div>${r.review.text ? `<p class="small">« ${esc(r.review.text)} »</p>` : ''}</div>` : ''}
        ${surveyCard(r, 'artisan')}`;
      break;
    }
    case 'refused':
      block = `<div class="card small">${t('pro_quote_refused_free')}${r.refuseReason ? `<br><b>${t('reason')} :</b> ${esc(r.refuseReason)}` : ''}</div>`; break;
    case 'cancelled':
      block = `<div class="card small">${t('pro_cancelled')}${r.cancelReason ? `<br><b>${t('reason')} :</b> ${esc(r.cancelReason)}` : ''}</div>`; break;
  }
  let map = null;
  return { html: `<div class="screen">
    ${showMap ? `<div class="map-wrap"><div id="map"></div><button class="icon-btn map-back" data-act="go" data-to="pro" aria-label="${t('back')}">${icon('back', 22, 'class="flip"')}</button>${r.status === 'enroute' ? `<div class="map-chip" data-live="gps">${window.__gps === 'denied' ? t('gps_denied') : `<i></i>${t('sharing_position')}`}</div>` : ''}</div>`
      : topbar(catName(r.category), r.id, 'pro', statusBadge(r.status))}
    <div class="scroll tight">
      <div class="card"><div class="row between"><span class="label">${t('mission')}</span>${showMap ? statusBadge(r.status) : ''}</div>
        <b style="font-size:18px">${c.catering ? esc(r.service?.title || '') : r.problems.map(problemName).join(', ') || catName(r.category)}</b>
        ${r.desc ? `<p class="small">« ${esc(r.desc)} »</p>` : ''}
        ${r.photos.length ? `<div class="photo-row">${r.photos.map(p => `<div class="photo has" style="background-image:url('${p}')"></div>`).join('')}</div>` : ''}
        <div class="small muted row" style="gap:6px">${icon('pin', 16)}${esc(r.address)}${cu.hint ? ' · ' + esc(cu.hint) : ''}</div>
        ${r.slot ? `<div class="small muted row" style="gap:6px">${icon('clock', 16)}${slotName(r.slot)}</div>` : ''}
        ${c.catering ? `<div class="small muted">${t('event_date')} : ${esc(r.date || '—')} · ${t('n_guests', { n: esc(r.guests || '—') })}</div>` : ''}
      </div>
      <div class="card row">${avatar(cu)}<div class="grow"><b>${esc(shortName(cu))}</b><div class="small muted">${t('client')}</div></div>
        <a class="icon-btn soft" href="tel:+212${cu.phone}" aria-label="${t('call')}">${icon('phone', 20)}</a><a class="icon-btn soft" href="#/chat/${r.id}" aria-label="${t('message')}">${icon('chat', 20)}</a></div>
      ${block}
      ${r.status === 'done' ? cashNote() : ''}
      <div class="card"><div class="label">${t('progress')}</div>${timeline(r)}</div>
      ${helpCard(r)}
    </div>
    ${action ? `<div class="footer-cta">${action}</div>` : ''}</div>`,
  after(root) {
    if (showMap) map = mountMap(root.querySelector('#map'), { home: r.pos, artisan: livePos(r), label: (me().firstName[0] + (me().lastName || ' ')[0]).toUpperCase(), eta: r.status === 'enroute' ? `${etaMin(r)} min` : '' });
    root.querySelector('[data-after]')?.addEventListener('change', async e => {
      const f = e.target.files?.[0]; if (!f) return;
      try { r.after = await readImage(f, 900); save(); } catch { toast(t('photo_error')); }
    });
  },
  live(root) {
    if (map && r.status === 'enroute') map.update(livePos(r), `${etaMin(r)} min`);
    const g = root.querySelector('[data-live="gps"]'); if (g && window.__gps === 'denied') g.textContent = t('gps_denied');
  } };
}

function quoteForm(r, catering = false, revising = false) {
  const q = r.quote || makeQuote(r);
  return `<form class="card" data-form="quote" data-id="${r.id}">
    <b>${catering ? t('confirm_price') : revising ? t('adjust_quote') : t('your_diagnosis_quote')}</b>
    ${revising ? `<p class="xs muted">${t('adjust_help')}</p>` : ''}
    <label class="field"><span>${catering ? t('details') : t('diagnosis')}</span><textarea class="input" name="diagnosis" required>${esc(q.diagnosis)}</textarea></label>
    <div class="grid2"><label class="field"><span>${catering ? t('price') : t('labor')} (MAD)</span><input class="input" type="number" min="0" name="labor" value="${q.labor}" required></label>
    ${catering ? '' : `<label class="field"><span>${t('parts')} (MAD)</span><input class="input" type="number" min="0" name="parts" value="${q.parts}"></label>`}</div>
    ${catering ? '' : `<label class="field"><span>${t('duration')}</span><input class="input" name="duration" value="${esc(q.duration)}"></label>`}
    <p class="xs muted">${catering ? t('quote_help') : t('quote_help_remote')}</p></form>`;
}

export function proRequests() {
  const list = mine(); const inc = incoming();
  return { html: `<div class="screen">${topbar(t('tab_requests'), '', '')}
    <div class="scroll tight">
      ${inc.length ? `<div class="label">${t('new_requests')}</div>${inc.map(r => `<a class="list-item" href="#/pro/request/${r.id}" style="border-color:var(--a)"><div class="av amber">${catIcon(r.category)}</div><div class="grow"><b>${catName(r.category)}</b><div class="small muted">${r.id} · ${esc(user(r.clientId)?.quarter || '')}</div></div><span class="badge amber">${t('new')}</span></a>`).join('')}` : ''}
      <div class="label">${t('my_missions')}</div>
      ${list.length ? list.map(r => `<a class="list-item" href="#/pro/mission/${r.id}"><div class="av">${catIcon(r.category)}</div><div class="grow"><b>${catName(r.category)}${r.problems[0] ? ' · ' + problemName(r.problems[0]) : ''}</b><div class="small muted">${r.id} · ${fmtDate(r.createdAt)} · ${esc(shortName(user(r.clientId)))}</div></div>${statusBadge(r.status)}</a>`).join('') : empty('list', t('no_missions'))}
    </div>${tabbar('artisan', 'pro/requests')}</div>` };
}

export function earnings() {
  const a = A();
  const closed = mine().filter(r => r.status === 'closed');
  return { html: `<div class="screen">${topbar(t('tab_earnings'), '', '')}
    <div class="scroll tight">
      <div class="grid2"><div class="card green" style="gap:2px"><span class="small" style="opacity:.85">${t('earned_today')}</span><b style="font-size:22px">${money(a.earningsToday)}</b></div><div class="card" style="gap:2px"><span class="small muted">${t('this_week')}</span><b style="font-size:22px">${money(a.earningsWeek)}</b></div></div>
      <div class="card"><div class="row between"><b>${t('commission_due')}</b><b>${money(a.commissionDue)}</b></div><p class="xs muted">${t('commission_explain')}</p>${a.commissionDue ? `<button class="btn sm" data-act="settle">${t('settle')}</button>` : ''}</div>
      <div class="label">${t('history')}</div>
      ${closed.length ? closed.map(r => { const total = r.status === 'refused' ? 0 : quoteTotal(r.quote); return `<a class="list-item" href="#/pro/mission/${r.id}"><div class="grow"><b>${catName(r.category)}</b><div class="small muted">${fmtDate(r.createdAt)} · ${r.status === 'refused' ? t('diag_only') : r.payMethod === 'cash' ? t('cash') : t('pm_card')}</div></div><b style="color:var(--g)">+ ${money(total * (1 - COMMISSION) + (r.review?.tip || 0))}</b></a>`; }).join('') : empty('wallet', t('no_earnings'))}
    </div>${tabbar('artisan', 'pro/earnings')}</div>` };
}

let S = null; // prestation en cours d'ajout
export function services() {
  const a = A();
  S ||= { photo: null };
  return { html: `<div class="screen">${topbar(t('my_services'), t('services_sub'), 'pro')}
    <div class="scroll tight">
      ${(a.services || []).map(s => `<div class="card">${s.photo ? `<div style="height:130px;border-radius:12px;background:url('${s.photo}') center/cover"></div>` : ''}
        <div class="row top"><div class="grow"><b>${esc(s.title)}</b><p class="small muted">${esc(s.desc || '')}</p></div><b>${money(s.price)}</b></div>
        <button class="btn red sm" data-act="rm-service" data-id="${s.id}">${icon('trash', 16)} ${t('remove')}</button></div>`).join('') || `<p class="muted small">${t('no_services')}</p>`}
      <form class="card" data-form="service">
        <b>${t('add_service')}</b>
        <label class="field"><span>${t('service_title')}</span><input class="input" name="title" required placeholder="${t('service_title_ph')}"></label>
        <label class="field"><span>${t('price')} (MAD)</span><input class="input" type="number" min="0" name="price" required></label>
        <label class="field"><span>${t('description')}</span><textarea class="input" name="desc" placeholder="${t('service_desc_ph')}"></textarea></label>
        <label class="upload ${S.photo ? 'done img' : ''}" style="min-height:120px;${S.photo ? `background-image:linear-gradient(rgba(0,0,0,.25),rgba(0,0,0,.25)),url('${S.photo}')` : ''}">${icon(S.photo ? 'check' : 'image', 22)}<span>${S.photo ? t('photo_added') : t('add_photo_opt')}</span><input type="file" accept="image/*" data-svc-photo></label>
        <button class="btn">${t('publish')}</button>
      </form>
    </div></div>`,
  after(root) {
    root.querySelector('[data-svc-photo]')?.addEventListener('change', async e => {
      const f = e.target.files?.[0]; if (!f) return;
      try { S.photo = await readImage(f, 800); rerender(); } catch { toast(t('photo_error')); }
    });
  } };
}

export function proProfile() {
  const a = A(); const u = me();
  const days = [t('d_mon'), t('d_tue'), t('d_wed'), t('d_thu'), t('d_fri'), t('d_sat'), t('d_sun')];
  return { html: `<div class="screen">${topbar(t('tab_profile'), '', '')}
    <div class="scroll tight">
      <div class="card row"><label class="photo-pick" title="${t('change_photo')}">${avatar(u, 'lg')}<span class="photo-edit">${icon('camera', 14)}</span><input type="file" accept="image/*" data-pro-photo hidden></label><div class="grow"><h2 style="font-size:20px">${esc(fullName(u))}</h2><div class="small muted">${a.trades.map(catName).join(' · ')}</div><span class="badge" style="margin-top:4px">${icon('shield', 13)} ${t('cni_verified')}</span></div></div>
      <div class="card"><div class="row between"><b>${t('radius')}</b><b>${a.radiusKm || 15} km</b></div><div class="chips">${[5, 10, 15, 25, 40].map(k => `<button class="chip ${(a.radiusKm || 15) === k ? 'on' : ''}" data-act="pro-radius" data-v="${k}">${k} km</button>`).join('')}</div><p class="xs muted">${t('radius_help')}</p></div>
      <div class="card"><div class="row between"><b>${t('zones')}</b></div><div class="chips">${ZONES.map(z => `<button class="chip ${a.zones.includes(z) ? 'on' : ''}" data-act="pro-zone" data-v="${esc(z)}">${esc(z)}</button>`).join('')}</div></div>
      <div class="card"><b>${t('pro_s3')}</b><div class="avail">
        <span></span><span class="h">${t('morning')}</span><span class="h">${t('afternoon')}</span><span class="h">${t('evening')}</span>
        ${days.map((d, i) => `<span class="d">${d}</span>${[0, 1, 2].map(j => `<button class="${a.avail[i][j] ? 'on' : ''}" data-act="pro-avail" data-i="${i}" data-j="${j}">${a.avail[i][j] ? t('available') : '—'}</button>`).join('')}`).join('')}
      </div></div>
      <div class="card row"><div class="grow"><b>${t('accept_urgent')}</b><p class="small muted">${t('accept_urgent_help')}</p></div><button class="switch ${a.urgent ? 'on' : ''}" data-act="pro-urgent" role="switch" aria-checked="${a.urgent}" aria-label="${t('accept_urgent')}"></button></div>
      <a class="list-item" href="#/pro/services">${icon('briefcase', 22, 'style="color:var(--g)"')}<b class="grow">${t('my_services')}</b>${icon('next', 18, 'class="flip"')}</a>
      <button class="list-item" data-act="lang" style="width:100%;text-align:start">${icon('globe', 22, 'style="color:var(--g)"')}<b class="grow">${t('language')}</b>${icon('next', 18, 'class="flip"')}</button>
      <button class="list-item" data-act="set-password" style="width:100%;text-align:start">${icon('lock', 22, 'style="color:var(--g)"')}<b class="grow">${t('set_password')}</b>${icon('next', 18, 'class="flip"')}</button>
      <button class="btn ghost block" data-act="logout">${icon('logout', 18)} ${t('logout')}</button>
    </div>${tabbar('artisan', 'pro/profile')}</div>`,
  after(root) {
    root.querySelector('[data-pro-photo]')?.addEventListener('change', async e => {
      const f = e.target.files?.[0]; if (!f) return;
      try { u.photo = await readImage(f, 400); save(); toast(t('photo_saved')); } catch { toast(t('photo_error')); }
    });
  } };
}

export const actions = {
  'toggle-online'() {
    const a = A(); a.online = !a.online; save(); toast(a.online ? t('now_online') : t('now_offline'));
    if (a.online && navigator.geolocation) navigator.geolocation.getCurrentPosition(p => { a.pos = [p.coords.latitude, p.coords.longitude]; save(true); }, () => {}, { timeout: 8000, maximumAge: 300000 });
  },
  settle() {
    const a = A();
    sheet(`<h2 style="font-size:20px">${t('settle')}</h2><p>${t('settle_text', { amount: money(a.commissionDue) })}</p>
      <div class="radio on"><i class="dot"></i>${icon('cash', 22)}<div class="grow"><b>${t('pm_cashplus')}</b><div class="small muted">${t('settle_code', { code: 'MLM-' + String(a.userId).slice(-4).toUpperCase() })}</div></div></div>
      <div class="radio"><i class="dot"></i>${icon('bank', 22)}<div class="grow"><b>${t('pm_transfer')}</b><div class="small muted">RIB Maalem SARL</div></div></div>
      <p class="small muted">${t('settle_after')}</p>`);
  },
  async accept(el) {
    const r = request(el.dataset.id);
    if (!r || r.status !== 'searching') { toast(t('already_taken')); return go('pro'); }
    el.disabled = true;
    const p0 = posOfArtisan(A());
    const dist = Math.round(Math.hypot((p0[0] - r.pos[0]) * 111, (p0[1] - r.pos[1]) * 92) * 10) / 10;
    const ok = await acceptRequest(r, dist);
    if (!ok) { toast(t('already_taken')); return go('pro'); }
    const rr = request(r.id);
    addMessage(r.id, db.uid, r.clientId, t('accepted_msg', { name: me().firstName }));
    save(true).then(() => notifyEvent('assigned', r.id));
    toast(t('request_accepted')); go('pro/mission/' + rr.id);
  },
  async decline(el) { const r = request(el.dataset.id); go('pro'); await declineRequest(r); },
  'on-way'(el) {
    const r = request(el.dataset.id); setStatus(r, 'enroute'); r.enrouteAt = Date.now();
    addMessage(r.id, r.artisanId, r.clientId, t('on_way_msg', { min: Math.max(3, Math.round((r.distance || 1) * 4)) }));
    save().then(() => notifyEvent('on_way', r.id));
  },
  arrived(el) { const r = request(el.dataset.id); setStatus(r, 'arrived'); addMessage(r.id, r.artisanId, r.clientId, t('arrived_msg')); save(); },
  'start-work'(el) { const r = request(el.dataset.id); setStatus(r, 'working'); addMessage(r.id, r.artisanId, r.clientId, t('start_work_msg')); save(); },
  'adjust-quote'(el) { const r = request(el.dataset.id); r._adjust = true; rerender(); },
  'adjust-cancel'(el) { const r = request(el.dataset.id); delete r._adjust; rerender(); },
  'send-revised'(el, e, root) {
    const form = root.querySelector('form[data-form="quote"]');
    if (!form.reportValidity()) return;
    const fd = new FormData(form); const r = request(el.dataset.id);
    const original = { ...r.quote }; delete original.revised; delete original.original;
    r.quote = { diagnosis: String(fd.get('diagnosis')).trim(), labor: Number(fd.get('labor')) || 0, parts: Number(fd.get('parts')) || 0, duration: String(fd.get('duration') || '—'), revised: true, original };
    delete r._adjust;
    setStatus(r, 'quote'); addMessage(r.id, r.artisanId, r.clientId, t('revised_sent_msg', { amount: money(quoteTotal(r.quote)) }), 'quote');
    save().then(() => notifyEvent('quote_revised', r.id)); toast(t('quote_sent'));
  },
  'pro-radius'(el) { const a = A(); a.radiusKm = Number(el.dataset.v); save(); },
  'set-password'() {
    sheet(`<h2 style="font-size:20px">${t('set_password')}</h2><p class="small muted">${t('set_password_help')}</p><form class="col gap16" data-form="password"><label class="field"><span>${t('new_password')}</span><input class="input" type="password" name="password" minlength="8" autocomplete="new-password" required></label><button class="btn">${t('save')}</button></form>`);
  },
  'send-quote'(el, e, root) {
    const form = root.querySelector('form[data-form="quote"]');
    if (!form.reportValidity()) return;
    const fd = new FormData(form); const r = request(el.dataset.id);
    r.quote = { diagnosis: String(fd.get('diagnosis')).trim(), labor: Number(fd.get('labor')) || 0, parts: Number(fd.get('parts')) || 0, duration: String(fd.get('duration') || '—') };
    setStatus(r, 'quote'); addMessage(r.id, r.artisanId, r.clientId, 'Devis envoyé', 'quote');
    save().then(() => notifyEvent('quote_sent', r.id)); toast(t('quote_sent'));
  },
  finish(el) {
    const r = request(el.dataset.id); setStatus(r, 'done');
    addMessage(r.id, r.artisanId, r.clientId, t('done_msg')); save().then(() => notifyEvent('done', r.id)); toast(t('client_notified'));
  },
  'pro-cancel'(el) { askCancel(request(el.dataset.id), 'artisan'); },
  'rm-service'(el) { if (confirm(t('confirm_remove'))) removeService(el.dataset.id); },
  'pro-zone'(el) { const a = A(); const v = el.dataset.v; const i = a.zones.indexOf(v); i < 0 ? a.zones.push(v) : a.zones.length > 1 && a.zones.splice(i, 1); save(); },
  'pro-avail'(el) { const a = A(); const d = a.avail[el.dataset.i]; d[el.dataset.j] = d[el.dataset.j] ? 0 : 1; save(); },
  'pro-urgent'() { const a = A(); a.urgent = !a.urgent; save(); },
};

export const forms = {
  service(fd, form) {
    const a = A();
    const s = { id: newId(), artisanId: a.userId, title: String(fd.get('title')).trim(), price: Number(fd.get('price')) || 0, desc: String(fd.get('desc') || '').trim(), photo: S?.photo || null };
    if (!s.title) return toast(t('fill_required'));
    (a.services ||= []).push(s); S = null; form.reset(); save(); toast(t('service_published'));
  },
  quote() {},
  async password(fd) {
    const err = await setPassword(String(fd.get('password') || ''));
    if (err) return toast(t('password_error'));
    close(); toast(t('password_saved'));
  },
};
