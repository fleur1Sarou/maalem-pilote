// Parcours client : accueil, demande, suivi sur la carte, devis, paiement, avis, messages
import { t, lang } from '../i18n.js';
import { icon } from '../icons.js';
import { esc, money, toast, readImage, now, initials } from '../util.js';
import {
  db, save, me, user, artisan, request, fullName, shortName, category, CATEGORIES, ZONES, matchingArtisans, nextDays, isoDay, posOfArtisan, notifyEvent,
  artisansFor, reviewsOf, messagesOf, addMessage, setStatus, createRequest, quoteTotal, livePos, etaMin, distanceKm, hasLiveGps, newId, zonePos,
  DEPOSIT, COMMISSION, HOME,
} from '../store.js';
import { topbar, tabbar, avatar, stars, catName, catIcon, problemName, slotName, statusBadge, timeline, empty, sheet, close, langBtn, fmtTime, fmtDate } from '../ui.js';
import { mountMap, pickMap, markersMap } from '../map.js';
import { helpCard, cashNote, askCancel, askRefuse, surveyCard } from './shared.js';
import { eventOn, evName, evMsg, bannerArt, playEffect } from '../events.js';
import { go, rerender, query } from '../router.js';

const ACTIVE = ['searching', 'assigned', 'quote', 'confirmed', 'enroute', 'arrived', 'working', 'done'];
const myRequests = () => db.requests.filter(r => r.clientId === db.session.userId).sort((a, b) => b.createdAt - a.createdAt);

function artisanRow(a, extra = '') {
  const u = user(a.userId);
  return `<a class="list-item" href="#/artisan/${a.userId}">
    ${avatar(u)}
    <div class="grow"><div class="row" style="gap:6px"><b>${esc(shortName(u))}</b>${a.online ? '<span class="badge" style="padding:2px 8px">● ' + t('online') + '</span>' : ''}</div>
      <div class="small muted">${a.trades.map(catName).join(' · ')} · ${t('verified_short')}${a.dist != null ? ' · ' + t('at_km', { km: a.dist.toFixed(1).replace('.', ',') }) : ''}</div></div>
    <div class="col" style="align-items:flex-end;gap:2px"><span class="row b" style="gap:4px">${icon('star', 14, 'style="color:var(--a)"')}${a.rating ? (a.rating ? a.rating.toFixed(1).replace('.', ',') : t('new_maalem')) : '—'}</span>${extra}</div>
  </a>`;
}

// Publicités du carrousel : celles de l'administration, sinon les messages de Maalem
function adSlides() {
  const ads = db.ads.filter(a => a.active);
  if (ads.length) return ads;
  return [
    { id: 'm1', title: t('price_before'), body: t('price_before_text'), link: '', color: '#9A6412', icon: 'file' },
    { id: 'm2', title: t('feasts_title'), body: t('feasts_text'), link: '#/cat/cuisine', color: '#0E5A4A', icon: 'chef' },
    { id: 'm3', title: t('mediation_title'), body: t('mediation_text'), link: '#/terms', color: '#1F4E79', icon: 'shield' },
  ];
}
function adCard(a) {
  const ext = /^https?:/.test(a.link || '');
  const tag = a.link ? `a href="${esc(a.link)}" ${ext ? 'target="_blank" rel="noopener sponsored"' : ''}` : 'div';
  return `<${tag} class="ad" style="background:${esc(a.color || '#0E5A4A')}">
    <div class="ad-text"><b>${esc(a.title)}</b>${a.body ? `<span>${esc(a.body)}</span>` : ''}</div>
    ${a.image ? `<div class="ad-img" style="background-image:url('${a.image}')"></div>` : a.icon ? `<div class="ad-ic">${icon(a.icon, 34)}</div>` : ''}
  </${tag.split(' ')[0]}>`;
}

export function home() {
  const u = me();
  const active = myRequests().find(r => ACTIVE.includes(r.status));
  const near = artisansFor(null, u.pos || HOME).slice(0, 4);
  const ev = eventOn();
  const slides = adSlides();
  return { html: `<div class="screen">
    <div class="hero slim" style="${ev ? `background:linear-gradient(120deg,${ev.colors[0]},${ev.colors[1]})` : ''}">
      ${ev ? bannerArt(ev) : ''}
      <div class="row between" style="position:relative"><div class="loc row" style="gap:6px">${icon('pin', 16)}<b>${esc(u.quarter || u.city || 'Casablanca')}</b></div>${langBtn()}</div>
      ${ev ? `<a class="event-pill" ${ev.cat ? `href="#/cat/${ev.cat}"` : ''}><b>${esc(evName(ev))}</b><span>${esc(evMsg(ev))}</span></a>` : ''}
      <form class="search" data-form="search" role="search" style="position:relative">${icon('search', 20)}<input name="q" placeholder="${t('search_ph')}" aria-label="${t('search')}"></form>
    </div>
    <div class="scroll">
      ${active ? `<a class="card tap green row" href="#/request/${active.id}" style="text-decoration:none">
        <div class="av" style="background:rgba(255,255,255,.15);color:#fff">${catIcon(active.category)}</div>
        <div class="grow"><b>${category(active.category).catering && active.status === 'working' ? t('booking_confirmed') : t('st_' + active.status)}</b><div class="small" style="opacity:.85">${catName(active.category)} · ${active.id}</div></div>${icon('next', 20, 'class="flip"')}</a>` : ''}
      <div class="ads" aria-label="${t('ads')}"><div class="ads-track" data-ads>${slides.map(adCard).join('')}</div>
        ${slides.length > 1 ? `<div class="ads-dots">${slides.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}</div>
      <div class="section-title">${t('services')}</div>
      <div class="services">${CATEGORIES.map(c => `<a class="svc" href="#/cat/${c.id}">${catIcon(c.id, 24)}<span>${catName(c.id)}</span></a>`).join('')}</div>
      <div class="section-title">${t('near_you')}<a href="#/search?q=" class="link small">${t('see_all')}</a></div>
      <div class="col gap8">${near.length ? near.map(a => artisanRow(a)).join('') : `<div class="card small muted center" style="padding:20px">${t('no_maalem_yet_home')}</div>`}</div>
    </div>
    ${tabbar('client', 'home')}
  </div>`,
  after(root) {
    if (ev) setTimeout(() => playEffect(ev), 400);
    const track = root.querySelector('[data-ads]');
    const dots = [...root.querySelectorAll('.ads-dots i')];
    if (!track || slides.length < 2) return;
    let i = 0;
    const show = k => { i = (k + slides.length) % slides.length; track.scrollTo({ left: track.clientWidth * i * (document.dir === 'rtl' ? -1 : 1), behavior: 'smooth' }); };
    track.addEventListener('scroll', () => { const k = Math.round(Math.abs(track.scrollLeft) / track.clientWidth); dots.forEach((d, n) => d.classList.toggle('on', n === k)); i = k; }, { passive: true });
    adTimer = setInterval(() => { if (document.body.contains(track)) show(i + 1); else clearInterval(adTimer); }, 5000);
  },
  cleanup() { clearInterval(adTimer); } };
}
let adTimer = null;

export function search() {
  const q = (query().get('q') || '').trim().toLowerCase();
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const nq = norm(q);
  const cats = CATEGORIES.filter(c => !nq || norm(catName(c.id)).includes(nq) || c.problems.some(p => norm(problemName(p)).includes(nq)));
  const catIds = nq ? cats.map(c => c.id) : [];
  const arts = artisansFor(null).filter(a => {
    const u = user(a.userId);
    return !nq || a.trades.some(tr => catIds.includes(tr)) || norm(fullName(u)).includes(nq) || a.trades.some(tr => norm(catName(tr)).includes(nq)) || (a.services || []).some(s => norm(s.title).includes(nq));
  });
  return { html: `<div class="screen">${topbar(q ? t('results_for', { q: esc(q) }) : t('all_maalems'), '', 'home')}
    <div class="scroll tight">
      <form class="search" data-form="search" style="border:1px solid var(--line)">${icon('search', 20)}<input name="q" value="${esc(q)}" placeholder="${t('search_ph')}"></form>
      ${cats.length && q ? `<div class="chips">${cats.map(c => `<a class="chip" href="#/cat/${c.id}" style="text-decoration:none;color:inherit">${catIcon(c.id, 16)} ${catName(c.id)}</a>`).join('')}</div>` : ''}
      ${arts.length ? arts.map(a => artisanRow(a)).join('') : empty('search', t('no_results'))}
    </div></div>` };
}

export function cat({ id }) {
  const c = category(id);
  if (!c) return go('home');
  const center = me().pos || HOME;
  const list = artisansFor(id, center);
  const mapPoints = list.filter(a => a.online).slice(0, 25).map(a => { const u = user(a.userId); return { pos: posOfArtisan(a), label: esc(initials(fullName(u))), photo: u.photo, href: '#/artisan/' + a.userId }; });
  const mapBlock = `<div class="map-wrap" style="height:220px;border-radius:16px;overflow:hidden;flex:none"><div id="catmap" style="position:absolute;inset:0"></div></div>
    <p class="xs muted">${t('map_legend')}</p>`;
  if (c.catering) {
    const dishes = list.flatMap(a => (a.services || []).map(s => ({ a, s })));
    return { html: `<div class="screen">${topbar(catName(id), t('cat_cuisine_sub'), 'home')}
      <div class="scroll tight">
        <div class="card amber small">${t('catering_info')}</div>
        <div class="section-title">${t('dishes')}</div>
        ${dishes.map(({ a, s }) => { const u = user(a.userId); return `<div class="card">
          <div class="row top"><div class="grow"><b>${esc(s.title)}</b><p class="small muted">${esc(s.desc || '')}</p></div><b style="white-space:nowrap">${money(s.price)}</b></div>
          ${s.photo ? `<div style="height:140px;border-radius:12px;background:url('${s.photo}') center/cover"></div>` : ''}
          <div class="row between"><a href="#/artisan/${a.userId}" class="row small" style="gap:8px;text-decoration:none;color:inherit">${avatar(u, '')}<span><b>${esc(shortName(u))}</b><br><span class="muted">★ ${(a.rating ? a.rating.toFixed(1).replace('.', ',') : t('new_maalem'))}</span></span></a>
          <a class="btn sm amber" href="#/request/new?cat=cuisine&art=${a.userId}&svc=${s.id}">${t('book')}</a></div></div>`; }).join('') || empty('chef', t('no_dishes'))}
        <div class="section-title">${t('cooks')}</div>
        ${mapBlock}
        ${list.map(a => artisanRow(a)).join('')}
      </div></div>`,
    after(root) { markersMap(root.querySelector('#catmap'), center, mapPoints); } };
  }
  return { html: `<div class="screen">${topbar(catName(id), t('n_available', { n: list.filter(a => a.online).length }), 'home')}
    <div class="scroll tight">
      <div class="card soft row top">${icon('shield', 22)}<div class="small">${t('cat_promise')}</div></div>
      <div class="section-title">${t('common_problems')}</div>
      <div class="chips">${c.problems.map(p => `<a class="chip" href="#/request/new?cat=${id}&pb=${p}" style="text-decoration:none;color:inherit">${problemName(p)}</a>`).join('')}</div>
      <div class="section-title">${t('maalems_around')}</div>
      ${mapBlock}
      ${list.map(a => artisanRow(a)).join('') || empty('user', t('no_maalem_here'))}
    </div>
    <div class="footer-cta"><a class="btn" href="#/request/new?cat=${id}">${t('request_intervention')}</a></div></div>`,
  after(root) { markersMap(root.querySelector('#catmap'), center, mapPoints); } };
}


export function artisanProfile({ id }) {
  const a = artisan(id); const u = user(id);
  if (!a || a.status !== 'approved') return go('home');
  const revs = reviewsOf(id);
  const isCook = a.trades.includes('cuisine');
  return { html: `<div class="screen">${topbar(esc(shortName(u)), a.trades.map(catName).join(' · '))}
    <div class="scroll tight">
      <div class="card center" style="gap:8px">
        ${avatar(u, 'lg')}
        <h2 style="font-size:22px">${esc(fullName(u))}</h2>
        <div class="row" style="gap:6px;justify-content:center"><span class="badge">${icon('shield', 13)} ${t('cni_verified')}</span>${a.online ? `<span class="badge soft-amber">● ${t('online')}</span>` : `<span class="badge gray">${t('offline')}</span>`}</div>
        <div class="grid2" style="grid-template-columns:repeat(3,1fr);width:100%;margin-top:6px">
          <div class="col center"><b style="font-size:20px">★ ${a.rating ? (a.rating ? a.rating.toFixed(1).replace('.', ',') : t('new_maalem')) : '—'}</b><span class="xs muted">${t('n_reviews', { n: a.reviewsCount })}</span></div>
          <div class="col center"><b style="font-size:20px">${a.missions}</b><span class="xs muted">${t('missions')}</span></div>
          <div class="col center"><b style="font-size:20px">${a.accepted} %</b><span class="xs muted">${t('accepted')}</span></div>
        </div>
      </div>
      ${a.bio ? `<div class="card"><div class="label">${t('about')}</div><p>${esc(a.bio)}</p><div class="small muted">${t('zones')} : ${a.zones.map(esc).join(', ')}</div></div>` : ''}
      ${(a.services || []).length ? `<div class="section-title">${t('services_published')}</div>${a.services.map(s => `<div class="card">
        ${s.photo ? `<div style="height:140px;border-radius:12px;background:url('${s.photo}') center/cover"></div>` : ''}
        <div class="row top"><div class="grow"><b>${esc(s.title)}</b><p class="small muted">${esc(s.desc || '')}</p></div><b style="white-space:nowrap">${money(s.price)}</b></div>
        <a class="btn sm ${isCook ? 'amber' : 'ghost'}" href="#/request/new?cat=${a.trades[0]}&art=${id}&svc=${s.id}">${isCook ? t('book') : t('request_this')}</a></div>`).join('')}` : ''}
      ${(a.works || []).length ? `<div class="section-title">${t('work_photos')}</div><div class="photo-row">${a.works.map(w => `<div class="photo has" style="width:96px;height:96px;background-image:url('${w}')"></div>`).join('')}</div>` : ''}
      <div class="section-title">${t('reviews')}</div>
      ${revs.length ? revs.slice(0, 8).map(r => `<div class="card" style="gap:6px"><div class="row between"><b>${esc(r.clientName)}</b>${stars(r.stars, 13)}</div>${r.text ? `<p class="small">${esc(r.text)}</p>` : ''}<span class="xs muted">${fmtDate(r.at)}</span></div>`).join('') : `<p class="muted small">${t('no_reviews')}</p>`}
    </div>
    ${isCook ? '' : `<div class="footer-cta"><a class="btn" href="#/request/new?cat=${a.trades[0]}&art=${id}">${t('ask_name', { name: esc(u.firstName) })}</a></div>`}</div>` };
}

// Brouillon de demande en cours
let D = null;
export function newRequest() {
  const q = query();
  const catId = q.get('cat') || 'plomberie';
  const c = category(catId) || category('plomberie');
  const key = location.hash;
  const u = me();
  if (!D || D.key !== key) {
    const art = q.get('art'); const svcId = q.get('svc');
    const svc = art && svcId ? (artisan(art)?.services || []).find(s => s.id === svcId) : null;
    const h = new Date().getHours();
    const firstDay = h >= 17 ? 1 : 0;
    const d0 = nextDays(2)[firstDay];
    D = { key, cat: c.id, problems: q.get('pb') ? [q.get('pb')] : [], photos: [], day: isoDay(d0), period: firstDay ? 0 : (h < 11 ? 0 : h < 16 ? 1 : 2), urgent: false,
      artisanId: art || null, service: svc || null,
      address: `${u.address || ''}${u.quarter ? ', ' + u.quarter : ''}, ${u.city || 'Casablanca'}`, pos: u.pos || HOME, guests: 10, date: '' };
  }
  const slot = c.catering ? null : (D.urgent ? 'asap' : `${D.day}|${D.period}`);
  const targetArt = D.artisanId ? user(D.artisanId) : null;
  const matches = c.catering || D.artisanId ? [] : matchingArtisans(c.id, D.pos, slot);
  let body = '';
  if (c.catering) {
    body = `${D.service ? `<div class="card amber"><div class="row top"><div class="grow"><b>${esc(D.service.title)}</b><p class="small">${esc(D.service.desc || '')}</p></div><b>${money(D.service.price)}</b></div><span class="small">${t('by_name', { name: esc(shortName(targetArt)) })}</span></div>` : ''}
      <div class="field"><span>${t('occasion')}</span><div class="chips">${c.problems.map(p => `<button type="button" class="chip amber ${D.problems.includes(p) ? 'on' : ''}" data-act="pb" data-v="${p}">${problemName(p)}</button>`).join('')}</div></div>
      <div class="grid2"><label class="field"><span>${t('event_date')}</span><input class="input" type="date" name="date" required value="${esc(D.date)}"></label>
      <label class="field"><span>${t('guests')}</span><input class="input" type="number" min="1" max="500" name="guests" value="${D.guests}"></label></div>
      <label class="field"><span>${t('details')}</span><textarea class="input" name="desc" placeholder="${t('catering_ph')}">${esc(D.desc || '')}</textarea></label>`;
  } else {
    body = `${targetArt ? `<div class="card soft row">${avatar(targetArt)}<div class="grow"><b>${esc(shortName(targetArt))}</b><p class="small muted">${t('direct_request')}</p></div></div>` : ''}
      ${D.service ? `<div class="card amber row"><div class="grow"><b>${esc(D.service.title)}</b><p class="small">${t('announced_price')}</p></div><b>${money(D.service.price)}</b></div>` : ''}
      <div class="field"><span>${t('what_problem')}</span><div class="chips">${c.problems.map(p => `<button type="button" class="chip ${D.problems.includes(p) ? 'on' : ''}" data-act="pb" data-v="${p}">${problemName(p)}</button>`).join('')}</div></div>
      <label class="field"><span>${t('describe')}</span><textarea class="input" name="desc" placeholder="${t('describe_ph')}">${esc(D.desc || '')}</textarea><small>${t('describe_help')}</small></label>
      <div class="field"><span>${t('photos')} <span class="muted small">${t('photos_help')}</span></span><div class="photo-row">
        ${D.photos.map((p, i) => `<div class="photo has" style="background-image:url('${p}')" data-act="rm-photo" data-i="${i}" title="${t('remove')}"></div>`).join('')}
        ${D.photos.length < 4 ? `<label class="photo">${icon('camera', 24)}<input type="file" accept="image/*" capture="environment" data-photo></label>` : ''}</div></div>`;
  }
  const loc = lang() === 'en' ? 'en-GB' : lang() === 'ar' ? 'ar-MA' : 'fr-FR';
  const slots = c.catering ? '' : `<div class="field"><span>${t('when')}</span>
      <div class="card row" style="padding:10px 14px"><div class="grow"><b>${t('urgent_label')}</b><p class="small muted">${t('urgent_help')}</p></div><button type="button" class="switch ${D.urgent ? 'on' : ''}" data-act="req-urgent" role="switch" aria-checked="${D.urgent}" aria-label="${t('urgent_label')}"></button></div>
      ${D.urgent ? '' : `<div class="chips" style="flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px">${nextDays(7).map(d => `<button type="button" class="chip ${D.day === isoDay(d) ? 'on' : ''}" data-act="req-day" data-v="${isoDay(d)}" style="flex:none">${d.toLocaleDateString(loc, { weekday: 'short', day: 'numeric' })}</button>`).join('')}</div>
      <div class="chips">${[0, 1, 2].map(p => `<button type="button" class="chip ${D.period === p ? 'on' : ''}" data-act="req-period" data-v="${p}">${t(['morning', 'afternoon', 'evening'][p])} · ${['8h–12h', '14h–18h', '18h–21h'][p]}</button>`).join('')}</div>`}
    </div>
    ${D.artisanId ? '' : `<div class="card ${matches.length ? 'soft' : 'amber'} small row top">${icon(matches.length ? 'check' : 'alert', 18)}<span>${matches.length ? t('n_matching', { n: matches.length }) : t('no_matching')}</span></div>`}`;
  return { html: `<div class="screen">${topbar(catName(c.id), c.catering ? t('booking') : t('step_request'))}
    <form class="scroll" data-form="new-request">
      ${body}
      <div class="field"><span>${t('address')}</span>
        <div class="map-wrap" style="height:200px;border-radius:14px;overflow:hidden"><div id="pickmap" style="position:absolute;inset:0"></div></div>
        <small>${t('map_pick_help')}</small>
        <div class="card row" style="padding:12px 14px">${icon('pin', 20, 'style="color:var(--g)"')}<span class="grow small">${esc(D.address)}</span><button type="button" class="link small" data-act="edit-address">${t('edit')}</button></div>
        <button type="button" class="link small" data-act="req-geo" style="align-self:flex-start">${icon('locate', 15)} ${t('use_my_position')}</button>
      </div>
      ${slots}
      ${c.catering ? '' : `<div class="card amber small row top">${icon('file', 18)}<span>${D.service ? t('fee_info_fixed') : t('quote_first_info')}</span></div>`}
    </form>
    <div class="footer-cta"><button class="btn" data-act="submit-request">${c.catering ? t('send_booking') : targetArt ? t('send_to_name', { name: esc(targetArt.firstName) }) : t('find_maalem')}</button></div></div>`,
  after(root) {
    root.querySelector('[data-photo]')?.addEventListener('change', async e => {
      const f = e.target.files?.[0]; if (!f) return;
      grab(root);
      try { D.photos.push(await readImage(f, 800)); rerender(); } catch { toast(t('photo_error')); }
    });
    pickMap(root.querySelector('#pickmap'), D.pos, p => { D.pos = p; D.movedPin = true; grab(root); clearTimeout(D._t); D._t = setTimeout(() => rerender(), 400); });
  } };
}
function grab(root) {
  const f = root.querySelector('form[data-form="new-request"]'); if (!f) return;
  const fd = new FormData(f); D.desc = fd.get('desc') || ''; if (fd.has('guests')) D.guests = fd.get('guests'); if (fd.has('date')) D.date = fd.get('date');
}

// Écran de suivi d'une demande : le devis est validé par les deux parties AVANT le déplacement
export function track({ id }) {
  const r = request(id);
  if (!r || r.clientId !== db.session.userId) return go('requests');
  const c = category(r.category);
  const a = r.artisanId ? artisan(r.artisanId) : null;
  const au = r.artisanId ? user(r.artisanId) : null;
  const total = quoteTotal(r.quote);
  const showMap = !c.catering && ['confirmed', 'enroute', 'arrived'].includes(r.status);
  const eta = () => etaMin(r);
  const kmTxt = () => distanceKm(r).toFixed(1).replace('.', ',');
  const arrival = () => fmtTime(now() + eta() * 60000);
  const no = `<span class="small" style="opacity:.8">${t('request_no', { id: r.id })}</span>`;

  let band = '', main = '', footer = '';
  const artisanCard = au && a ? `<div class="card row">${avatar(au)}<div class="grow"><b>${esc(shortName(au))}</b><div class="small muted">${a.trades.map(catName).join(' · ')} · ★ ${(a.rating ? a.rating.toFixed(1).replace('.', ',') : t('new_maalem'))}</div></div>
    <a class="icon-btn soft" href="tel:+212${au.phone}" aria-label="${t('call')}">${icon('phone', 20)}</a><a class="icon-btn soft" href="#/chat/${r.id}" aria-label="${t('message')}">${icon('chat', 20)}</a></div>` : '';
  const agree = (pro, cli) => `<div class="card small" style="gap:8px"><div class="label">${t('both_agree')}</div>
    <div class="row" style="gap:8px">${icon(pro ? 'check' : 'clock', 18, `style="color:${pro ? 'var(--g)' : 'var(--muted)'}"`)}<span>${t('agree_pro', { name: esc(au?.firstName || '') })}</span></div>
    <div class="row" style="gap:8px">${icon(cli ? 'check' : 'clock', 18, `style="color:${cli ? 'var(--g)' : 'var(--muted)'}"`)}<span>${t('agree_client')}</span></div></div>`;

  switch (r.status) {
    case 'searching':
      main = `<div class="card center" style="padding:34px 16px;gap:14px">
        <div class="ring" style="width:110px;height:110px"><svg width="110" height="110" viewBox="0 0 110 110"><circle cx="55" cy="55" r="48" fill="none" stroke="var(--g-soft)" stroke-width="8"/><circle cx="55" cy="55" r="48" fill="none" stroke="var(--g)" stroke-width="8" stroke-dasharray="80 222" stroke-linecap="round"><animateTransform attributeName="transform" type="rotate" from="0 55 55" to="360 55 55" dur="1.2s" repeatCount="indefinite"/></circle></svg><div>${catIcon(r.category, 34)}</div></div>
        <h2 style="font-size:22px">${r.targetId ? t('waiting_name', { name: esc(user(r.targetId).firstName) }) : t('searching_title')}</h2>
        <p class="muted small">${t('searching_sub')}</p></div>
        <div class="card soft small row top">${icon('bell', 18)}<span>${t('searching_real')}</span></div>`;
      footer = `<button class="btn red" data-act="cancel-req" data-id="${r.id}">${t('cancel_request')}</button>`;
      break;
    case 'assigned':
      band = `<div class="status-band">${no}<h2>${t('name_accepted', { name: esc(au.firstName) })}</h2><div class="sub">${c.catering ? t('preparing_quote_c') : t('preparing_quote')}</div></div>`;
      main = c.catering ? '' : `<a class="card tap amber row top" href="#/chat/${r.id}" style="text-decoration:none;color:inherit">${icon('camera', 22)}<div class="grow"><b>${t('help_diag_title')}</b><p class="small">${t('help_diag_text')}</p></div></a>`;
      footer = `<button class="btn red" data-act="cancel-req" data-id="${r.id}">${t('cancel')}</button>`;
      break;
    case 'quote': {
      const dep = Math.round(total * DEPOSIT);
      const revised = !!r.quote?.revised;
      const extra = revised ? Math.max(0, total - r.deposit) : 0;
      main = `${revised ? `<div class="card amber small row top">${icon('alert', 18)}<span>${t('revised_info', { name: esc(au.firstName) })}</span></div>` : ''}
        <div class="card"><div class="label">${c.catering ? t('booking_summary') : t('diagnosis')}</div><p>${esc(r.quote.diagnosis)}</p></div>
        <div class="card"><div class="label">${t('quote_detail')}</div>
          ${c.catering ? `<div class="kv"><span>${esc(r.service?.title || catName(r.category))}</span><span>${money(r.quote.labor)}</span></div><div class="kv"><span>${t('guests')}</span><span>${esc(r.guests || '—')}</span></div><div class="kv"><span>${t('event_date')}</span><span>${esc(r.date || '—')}</span></div>`
          : `<div class="kv"><span>${t('labor')}</span><span>${money(r.quote.labor)}</span></div><div class="kv"><span>${t('parts')}</span><span>${money(r.quote.parts)}</span></div><div class="kv"><span>${t('duration')}</span><span>${esc(r.quote.duration || '—')}</span></div>`}
          <div class="divider"></div>
          <div class="row between"><b style="font-size:17px">${t('total')}</b><span class="big-price">${money(total)}</span></div>
          ${revised ? `<p class="xs muted">${t('revised_rest', { deposit: money(r.deposit), rest: money(extra) })}</p>`
          : `<div class="card soft row between" style="padding:10px 14px"><b style="color:var(--g)">${t('deposit_now')}</b><b style="color:var(--g)">${money(dep)}</b></div>
          <p class="xs muted">${t('rest_after', { rest: money(total - dep) })}</p>`}</div>
        ${revised ? '' : agree(true, false)}
        <div class="card soft small row top">${icon('shield', 18)}<span>${t('intermediary_note')}</span></div>`;
      band = `<div class="status-band">${no}<h2>${revised ? t('revised_quote') : t('your_quote')}</h2><div class="sub">${t(c.catering ? 'quote_from_c' : revised ? 'revised_sub' : 'quote_before_move', { name: esc(au.firstName) })}</div></div>`;
      footer = `<button class="btn ghost" data-act="refuse-quote" data-id="${r.id}">${t('refuse')}</button>${revised ? `<button class="btn" data-act="accept-revised" data-id="${r.id}">${t('accept_quote')}</button>` : `<a class="btn" href="#/pay/${r.id}">${t('accept_quote')}</a>`}`;
      break;
    }
    case 'confirmed':
      band = `<div class="status-band">${no}<h2>${c.catering ? t('booking_confirmed') : t('rdv_confirmed')}</h2><div class="sub">${c.catering ? t('booking_confirmed_sub') : t('rdv_confirmed_sub', { name: esc(au.firstName), when: r.slot ? slotName(r.slot) : '' })}</div></div>`;
      main = agree(true, true);
      footer = `<button class="btn ghost" data-act="cancel-req" data-id="${r.id}">${t('cancel')}</button>`;
      break;
    case 'enroute':
      band = `<div class="status-band">${no}<h2>${t('name_on_way', { name: esc(au.firstName) })}</h2><div class="sub" data-live="eta">${t('arrival_at', { time: arrival(), min: eta(), km: kmTxt() })}</div></div>`;
      break;
    case 'arrived':
      band = `<div class="status-band">${no}<h2>${t('name_arrived', { name: esc(au.firstName) })}</h2><div class="sub">${t('arrived_sub')}</div></div>`;
      break;
    case 'working':
      band = `<div class="status-band">${no}<h2>${t('work_in_progress')}</h2><div class="sub">${t('work_in_progress_sub', { name: esc(au.firstName) })}</div></div>`;
      break;
    case 'done':
      return review({ id });
    case 'closed':
      band = `<div class="status-band">${no}<h2>${t('all_done')}</h2><div class="sub">${t('thanks_review')}</div></div>`;
      main = `<div class="card"><div class="kv"><span>${t('total')}</span><b>${money(total)}</b></div><div class="kv"><span>${t('deposit')}</span><span>${money(r.deposit)}</span></div><div class="kv"><span>${t('paid_after')}</span><span>${money(r.paidRest)}</span></div>${r.review?.tip ? `<div class="kv"><span>${t('tip')}</span><span>${money(r.review.tip)}</span></div>` : ''}</div>
        ${r.review ? `<div class="card" style="gap:6px"><div class="row between"><b>${t('your_review')}</b>${stars(r.review.stars)}</div>${r.review.text ? `<p class="small">${esc(r.review.text)}</p>` : ''}</div>` : ''}`;
      main += surveyCard(r, 'client');
      footer = au ? `<a class="btn" href="#/request/new?cat=${r.category}&art=${r.artisanId}">${t('book_again', { name: esc(au.firstName) })}</a>` : '';
      break;
    case 'refused':
      band = `<div class="status-band" style="background:#5E6763"><h2>${t('quote_refused')}</h2><div class="sub">${t('quote_refused_free')}</div></div>`;
      footer = `<a class="btn" href="#/cat/${r.category}">${t('find_other')}</a>`;
      break;
    case 'cancelled':
      band = `<div class="status-band" style="background:#5E6763"><h2>${t('st_cancelled')}</h2><div class="sub">${r.cancelReason ? esc((r.cancelledBy === r.clientId ? t('cancelled_by_you') : t('cancelled_by_pro')) + ' · ' + r.cancelReason) : t('cancelled_sub')}</div></div>`;
      footer = `<a class="btn" href="#/request/new?cat=${r.category}">${t('new_request')}</a>`;
      break;
  }

  const html = `<div class="screen">
    ${showMap ? `<div class="map-wrap"><div id="map"></div>
      <button class="icon-btn map-back" data-act="go" data-to="home" aria-label="${t('back')}">${icon('back', 22, 'class="flip"')}</button>
      <div class="map-chip" data-live="gps" style="${hasLiveGps(r) ? '' : 'display:none'}"><i></i>${t('live_position')}</div>
      <button class="icon-btn map-recenter" data-act="recenter" aria-label="${t('recenter')}">${icon('locate', 20)}</button></div>`
      : topbar(catName(r.category), r.id, 'requests', `${statusBadge(r.status)}`)}
    ${band}
    <div class="scroll tight">
      ${main}
      ${artisanCard}
      <div class="card"><div class="label">${t('progress')}</div>${timeline(r)}</div>
      <div class="card small" style="gap:6px"><div class="kv"><span>${t('address')}</span><span style="text-align:end">${esc(r.address)}</span></div>${r.slot ? `<div class="kv"><span>${t('when')}</span><span>${slotName(r.slot)}</span></div>` : ''}${r.problems.length ? `<div class="kv"><span>${t('problem')}</span><span>${r.problems.map(problemName).join(', ')}</span></div>` : ''}</div>
      ${helpCard(r)}
    </div>
    ${footer ? `<div class="footer-cta">${footer}</div>` : ''}
  </div>`;

  let map = null;
  return {
    html,
    after(root) {
      if (showMap) map = mountMap(root.querySelector('#map'), { home: r.pos, artisan: livePos(r), label: au ? (au.firstName[0] + (au.lastName || ' ')[0]).toUpperCase() : 'M', eta: r.status === 'enroute' ? `${eta()} min` : '' });
      window.__maalemMap = map;
    },
    live(root) {
      if (!showMap || !map) return;
      map.update(livePos(r), r.status === 'enroute' ? `${eta()} min` : r.status === 'arrived' ? '' : undefined);
      const g = root.querySelector('[data-live="gps"]'); if (g) g.style.display = hasLiveGps(r) ? '' : 'none';
      const el = root.querySelector('[data-live="eta"]');
      if (el && r.status === 'enroute') el.textContent = t('arrival_at', { time: arrival(), min: eta(), km: kmTxt() });
    },
  };
}

export function pay({ id }) {
  const r = request(id);
  if (!r || r.status !== 'quote') return go('request/' + id);
  const total = quoteTotal(r.quote), dep = Math.round(total * DEPOSIT);
  const m = r._pm || 'cash';
  const opts = [['cash', 'wallet', t('pm_cash_test'), t('pm_cash_test_sub')], ['card', 'card', t('pm_card') + ' ' + t('simulated'), t('pm_card_sub')], ['cashplus', 'cash', t('pm_cashplus') + ' ' + t('simulated'), t('pm_cashplus_sub')]];
  return { html: `<div class="screen">${topbar(t('pay_deposit'), t('pay_step'))}
    <div class="scroll tight">
      <div class="card green center" style="padding:24px 16px"><span class="small" style="opacity:.85">${t('deposit_pct_now', { pct: Math.round(DEPOSIT * 100) })}</span><span class="big-price" style="font-size:40px">${money(dep)}</span><span class="small" style="opacity:.85">${t('on_total', { total: money(total) })}</span></div>
      ${cashNote()}
      <div class="label">${t('payment_method')}</div>
      ${opts.map(([k, ic, title, sub]) => `<div class="radio ${m === k ? 'on' : ''}" data-act="pm" data-v="${k}" data-id="${r.id}" role="radio" aria-checked="${m === k}"><i class="dot"></i>${icon(ic, 22)}<div class="grow"><b>${title}</b><div class="small muted">${sub}</div></div></div>`).join('')}
      ${m === 'card' ? `<div class="card soft small row top">${icon('lock', 18)}<span>${t('card_demo')}</span></div>` : ''}
      <p class="xs muted">${t('deposit_policy')}</p>
    </div>
    <div class="footer-cta"><button class="btn" data-act="pay" data-id="${r.id}">${m === 'cash' ? `${icon('check', 18)} ${t('confirm_cash_deposit', { amount: money(dep) })}` : `${icon('lock', 18)} ${t('pay_amount', { amount: money(dep) })}`}</button></div></div>` };
}

const TAGS = ['ponctuel', 'propre', 'poli', 'prix', 'conseil'];
export function review({ id }) {
  const r = request(id);
  if (!r) return go('requests');
  const au = user(r.artisanId);
  const c = category(r.category);
  const total = quoteTotal(r.quote);
  const rest = Math.max(0, total - r.deposit - (r.status === 'refused' ? 0 : 0));
  const R = r._rv || (r._rv = { stars: 5, tags: [], tip: 0, method: 'cash' });
  return { html: `<div class="screen">
    <div class="hero"><div class="row between"><span class="small" style="opacity:.8">${t('request_no', { id: r.id })}</span><span class="badge" style="background:var(--g-soft)">${t('work_finished')}</span></div>
      <h2>${c.catering ? t('delivered') : t('repaired')}</h2><p>${t('check_and_pay', { name: esc(au.firstName) })}</p></div>
    <form class="scroll tight" data-form="review" data-id="${r.id}">
      ${r.after ? `<div class="grid2"><div class="col"><span class="xs muted">${t('before')}</span><div style="height:110px;border-radius:12px;background:${r.photos[0] ? `url('${r.photos[0]}') center/cover` : '#E4E2DA'}"></div></div><div class="col"><span class="xs muted">${t('after')}</span><div style="height:110px;border-radius:12px;background:url('${r.after}') center/cover"></div></div></div>` : ''}
      ${cashNote()}
      <div class="card">
        <div class="kv"><span>${t('quote_total')}</span><span>${money(total)}</span></div>
        <div class="kv"><span>${t('deposit_already')}</span><span>− ${money(r.deposit)}</span></div>
        <div class="divider"></div>
        <div class="row between"><b>${t('left_to_pay')}</b><span class="big-price">${money(rest)}</span></div>
        <div class="seg"><button type="button" class="${R.method === 'cash' ? 'on' : ''}" data-act="rv-method" data-v="cash" data-id="${r.id}">${t('cash')}</button><button type="button" class="${R.method === 'card' ? 'on' : ''}" data-act="rv-method" data-v="card" data-id="${r.id}">${t('pm_card')}</button></div>
      </div>
      <div class="card">
        <b>${t('how_was_it')}</b>
        <div class="row between"><div class="star-pick">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="${n <= R.stars ? 'on' : ''}" data-act="rv-star" data-v="${n}" data-id="${r.id}" aria-label="${n}">${icon('star', 32)}</button>`).join('')}</div><span class="small muted">${t('stars_' + R.stars)}</span></div>
        <div class="chips">${TAGS.map(k => `<button type="button" class="chip ${R.tags.includes(k) ? 'on' : ''}" data-act="rv-tag" data-v="${k}" data-id="${r.id}">${t('tag_' + k)}</button>`).join('')}</div>
        <label class="field"><span class="small muted">${t('a_word', { name: esc(au.firstName) })}</span><textarea class="input" name="text" style="min-height:70px" placeholder="${t('review_ph')}"></textarea></label>
        <div class="field"><span class="small muted">${t('tip_q')}</span><div class="chips">${[0, 20, 50, 100].map(v => `<button type="button" class="chip amber ${R.tip === v ? 'on' : ''}" data-act="rv-tip" data-v="${v}" data-id="${r.id}">${v ? money(v) : t('no_tip')}</button>`).join('')}</div></div>
      </div>
    </form>
    <div class="footer-cta"><button class="btn" data-act="submit-review">${R.method === 'cash' ? t('confirm_cash', { amount: money(rest + R.tip) }) : t('pay_card_amount', { amount: money(rest + R.tip) })}</button></div></div>` };
}

export function requests() {
  const list = myRequests();
  const tab = query().get('tab') || 'ongoing';
  const shown = list.filter(r => tab === 'ongoing' ? ACTIVE.includes(r.status) : !ACTIVE.includes(r.status));
  return { html: `<div class="screen">${topbar(t('tab_my_requests'), '', '')}
    <div class="scroll tight">
      <div class="seg"><button class="${tab === 'ongoing' ? 'on' : ''}" data-act="go" data-to="requests?tab=ongoing">${t('ongoing')}</button><button class="${tab === 'history' ? 'on' : ''}" data-act="go" data-to="requests?tab=history">${t('history')}</button></div>
      ${shown.length ? shown.map(r => { const au = r.artisanId ? user(r.artisanId) : null; return `<a class="list-item" href="#/request/${r.id}">
        <div class="av">${catIcon(r.category)}</div>
        <div class="grow"><b>${catName(r.category)}${r.problems[0] ? ' · ' + problemName(r.problems[0]) : ''}</b><div class="small muted">${r.id} · ${fmtDate(r.createdAt)}${au ? ' · ' + esc(shortName(au)) : ''}</div></div>
        <div class="col" style="align-items:flex-end;gap:4px">${statusBadge(r.status)}${r.quote ? `<span class="small b">${money(quoteTotal(r.quote))}</span>` : ''}</div></a>`; }).join('')
      : empty('list', tab === 'ongoing' ? t('no_ongoing') : t('no_history'), tab === 'ongoing' ? `<a class="btn sm" href="#/home">${t('new_request')}</a>` : '')}
    </div>${tabbar('client', 'requests')}</div>` };
}

export function messages(role = 'client') {
  const uid = db.session.userId;
  const reqs = db.requests.filter(r => (role === 'client' ? r.clientId === uid : r.artisanId === uid) && messagesOf(r.id).length)
    .sort((a, b) => (messagesOf(b.id).at(-1)?.at || 0) - (messagesOf(a.id).at(-1)?.at || 0));
  return { html: `<div class="screen">${topbar(t('tab_messages'), '', role === 'client' ? '' : 'pro')}
    <div class="scroll tight">${reqs.length ? reqs.map(r => {
      const other = user(role === 'client' ? (r.artisanId || r.targetId) : r.clientId);
      const ms = messagesOf(r.id); const last = ms.at(-1);
      const unread = ms.filter(m => m.to === uid && !m.read).length;
      return `<a class="list-item" href="#/chat/${r.id}">${avatar(other)}<div class="grow"><div class="row between"><b>${esc(shortName(other))}</b><span class="xs muted">${fmtTime(last.at)}</span></div>
        <div class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${last.kind === 'quote' ? t('quote_sent_msg') : esc(last.text)}</div></div>${unread ? `<span class="badge amber">${unread}</span>` : ''}</a>`;
    }).join('') : empty('chat', t('no_messages'))}</div>
    ${role === 'client' ? tabbar('client', 'messages') : tabbar('artisan', '')}</div>` };
}

export function chat({ id }) {
  const r = request(id);
  const uid = db.session.userId;
  if (!r || (r.clientId !== uid && r.artisanId !== uid)) return go('');
  const otherId = r.clientId === uid ? (r.artisanId || r.targetId) : r.clientId;
  const other = user(otherId);
  let changed = false;
  messagesOf(id).forEach(m => { if (m.to === uid && !m.read) { m.read = true; changed = true; } });
  if (changed) save(true);
  const isClient = r.clientId === uid;
  const ms = messagesOf(id);
  return { html: `<div class="screen">${topbar(esc(shortName(other)), `${t('st_' + r.status)} · ${r.id}`, 'back', `<a class="icon-btn soft" href="tel:+212${other.phone}" aria-label="${t('call')}">${icon('phone', 20)}</a>`)}
    <div class="chat" id="chat">
      <div class="msg sys">${t('request_no', { id: r.id })} · ${catName(r.category)}</div>
      ${ms.map(m => m.kind === 'quote' && r.quote ? `<a class="msg ${m.from === uid ? 'me' : ''}" href="#/${isClient ? 'request' : 'pro/mission'}/${r.id}" style="text-decoration:none;${m.from === uid ? '' : 'border:2px solid var(--g)'}"><span class="label" style="color:inherit">${t('quote_sent_msg')}</span><br><b style="font-size:22px">${money(quoteTotal(r.quote))}</b><br><span class="small">${t('see_quote')} →</span><time>${fmtTime(m.at)}</time></a>`
        : `<div class="msg ${m.from === uid ? 'me' : ''}">${esc(m.text)}<time>${fmtTime(m.at)}</time></div>`).join('')}
    </div>
    <form class="composer" data-form="chat" data-id="${r.id}"><input name="text" placeholder="${t('write_message')}" autocomplete="off" aria-label="${t('write_message')}"><button aria-label="${t('send')}">${icon('send', 20, 'class="flip"')}</button></form></div>`,
  after(root) { const c = root.querySelector('#chat'); c.scrollTop = c.scrollHeight; } };
}

export function profile() {
  const u = me();
  const done = db.requests.filter(r => r.clientId === u.id && r.status === 'closed').length;
  return { html: `<div class="screen">${topbar(t('tab_profile'), '', '')}
    <div class="scroll tight">
      <div class="card row">${avatar(u, 'lg')}<div class="grow"><h2 style="font-size:20px">${esc(fullName(u))}</h2><div class="small muted" dir="ltr" style="text-align:start">+212 ${esc(u.phone)}</div><div class="small muted">${t('n_done', { n: done })}</div></div></div>
      <div class="card" style="gap:0;padding:4px 16px">
        ${[['pin', t('my_address'), esc(`${u.address || ''}, ${u.quarter || ''}`), 'edit-profile'], ['globe', t('language'), { fr: 'Français', en: 'English', ar: 'الدارجة' }[lang()], 'lang'], ['bell', t('notifications'), t('notif_on'), ''], ['shield', t('help_guarantee'), t('guarantee_short'), 'help']].map(([ic, a, b, act], i) => `
        <button class="row" ${act ? `data-act="${act}"` : ''} style="padding:14px 0;width:100%;text-align:start;${i ? 'border-top:1px solid var(--line)' : ''}">${icon(ic, 20, 'style="color:var(--g)"')}<span class="grow"><b>${a}</b><br><span class="small muted">${b}</span></span>${act ? icon('next', 18, 'class="flip" style="color:var(--muted)"') : ''}</button>`).join('')}
      </div>
      <div class="card soft"><b>${t('become_maalem')}</b><p class="small">${t('become_maalem_text')}</p></div>
      <button class="btn ghost block" data-act="logout">${icon('logout', 18)} ${t('logout')}</button>
    </div>${tabbar('client', 'profile')}</div>` };
}

function payRest(r) {
  const R = r._rv;
  r.paidRest = Math.max(0, quoteTotal(r.quote) - r.deposit);
  r.payMethod = R.method;
  r.review = { stars: R.stars, tags: R.tags, text: R.text || '', tip: R.tip };
  db.reviews.push({ id: newId(), req: r.id, artisanId: r.artisanId, clientId: db.uid, clientName: shortName(me()), stars: R.stars, tags: R.tags, text: R.text || '', tip: R.tip, at: now() });
  delete r._rv;
  setStatus(r, 'closed');
}

export const actions = {
  lang() { import('../i18n.js').then(m => m.pickLang()); },
  pb(el, e, root) { grab(root); const v = el.dataset.v; const i = D.problems.indexOf(v); i < 0 ? D.problems.push(v) : D.problems.splice(i, 1); rerender(); },
  'req-day'(el, e, root) { grab(root); D.day = el.dataset.v; rerender(); },
  'req-period'(el, e, root) { grab(root); D.period = Number(el.dataset.v); rerender(); },
  'req-urgent'(el, e, root) { grab(root); D.urgent = !D.urgent; rerender(); },
  'rm-photo'(el, e, root) { grab(root); D.photos.splice(Number(el.dataset.i), 1); rerender(); },
  'edit-address'(el, e, root) {
    grab(root);
    sheet(`<h2 style="font-size:20px">${t('address')}</h2><form class="col gap16" data-form="address"><label class="field"><span>${t('address')}</span><input class="input" name="address" value="${esc(D.address)}" required></label><button class="btn">${t('save')}</button></form>`);
  },
  'req-geo'(el, e, root) {
    grab(root);
    if (!navigator.geolocation) return toast(t('geo_unavailable'));
    toast(t('geo_searching'));
    navigator.geolocation.getCurrentPosition(p => { D.pos = [p.coords.latitude, p.coords.longitude]; if (!D.address || D.address.startsWith(', ')) D.address = t('geo_address'); toast(t('geo_ok')); rerender(); },
      () => toast(t('geo_denied')), { timeout: 8000 });
  },
  'submit-request'(el, e, root) {
    grab(root);
    const c = category(D.cat);
    if (!c.catering && !D.problems.length && !D.service) return toast(t('pick_problem'));
    if (c.catering && !D.date) return toast(t('pick_date'));
    if (c.catering && !D.service) {
      // Sans plat choisi : on prend le premier plat de la cuisinière ou un devis libre
      const cook = D.artisanId ? artisan(D.artisanId) : null;
      D.artisanId = cook?.userId || null;
      D.service = cook?.services?.[0] || null;
    }
    if (!c.catering && !D.artisanId && !matchingArtisans(c.id, D.pos, D.urgent ? 'asap' : `${D.day}|${D.period}`).length && !confirm(t('no_matching_confirm'))) return;
    const slot = c.catering ? null : (D.urgent ? 'asap' : `${D.day}|${D.period}`);
    const r = createRequest({ category: D.cat, problems: D.problems, desc: D.desc, photos: D.photos, address: D.address, pos: D.pos, slot, targetId: D.artisanId, service: D.service, guests: D.guests, date: D.date });
    if (D.artisanId) addMessage(r.id, r.clientId, D.artisanId, D.desc || t('new_request_msg'));
    save(true).then(() => notifyEvent('new_request', r.id));
    D = null;
    toast(t('request_sent'));
    go('request/' + r.id);
  },
  'cancel-req'(el) {
    const r = request(el.dataset.id);
    if (r.status === 'searching') {
      if (!confirm(t('confirm_cancel'))) return;
      r.cancelReason = t('rs_avant_maalem'); r.cancelledBy = db.uid;
      setStatus(r, 'cancelled'); save(); toast(t('request_cancelled'));
      return;
    }
    askCancel(r, 'client');
  },
  'refuse-quote'(el) {
    const r = request(el.dataset.id);
    if (r.quote?.revised) {
      // Ajustement refusé : on garde le devis déjà accepté, les travaux continuent
      if (!confirm(t('confirm_refuse_revised'))) return;
      r.quote = r.quote.original || r.quote; delete r.quote.revised;
      setStatus(r, 'working');
      addMessage(r.id, r.clientId, r.artisanId, t('revised_refused_msg'));
      return save();
    }
    askRefuse(r);
  },
  pm(el) { const r = request(el.dataset.id); r._pm = el.dataset.v; save(true); rerender(); },
  pay(el) {
    const r = request(el.dataset.id);
    el.disabled = true; el.textContent = t('paying');
    setTimeout(() => {
      r.deposit = Math.round(quoteTotal(r.quote) * DEPOSIT); r.payMethod = r._pm || 'cash'; delete r._pm;
      setStatus(r, 'confirmed');
      addMessage(r.id, r.clientId, r.artisanId, t(r.payMethod === 'cash' ? 'quote_accepted_cash_msg' : 'quote_accepted_msg', { amount: money(r.deposit) }));
      save(true).then(() => notifyEvent('quote_accepted', r.id)); toast(t('quote_ok')); go('request/' + r.id);
    }, 900);
  },
  'accept-revised'(el) {
    const r = request(el.dataset.id);
    delete r.quote.original; delete r.quote.revised;
    setStatus(r, 'working');
    addMessage(r.id, r.clientId, r.artisanId, t('revised_accepted_msg', { amount: money(quoteTotal(r.quote)) }));
    save(true); toast(t('quote_ok'));
  },
  'rv-star'(el) { const r = request(el.dataset.id); r._rv.stars = Number(el.dataset.v); keepText(r); rerender(); },
  'rv-tag'(el) { const r = request(el.dataset.id); const tg = r._rv.tags; const i = tg.indexOf(el.dataset.v); i < 0 ? tg.push(el.dataset.v) : tg.splice(i, 1); keepText(r); rerender(); },
  'rv-tip'(el) { const r = request(el.dataset.id); r._rv.tip = Number(el.dataset.v); keepText(r); rerender(); },
  'rv-method'(el) { const r = request(el.dataset.id); r._rv.method = el.dataset.v; keepText(r); rerender(); },
  'submit-review'(el, e, root) {
    const form = root.querySelector('form[data-form="review"]');
    const r = request(form.dataset.id);
    r._rv.text = String(new FormData(form).get('text') || '').trim();
    payRest(r); save(); toast(t('thanks_review')); go('request/' + r.id);
  },
  recenter() { window.__maalemMap?.recenter?.(); },
  'edit-profile'() {
    const u = me();
    sheet(`<h2 style="font-size:20px">${t('my_address')}</h2><form class="col gap16" data-form="profile">
      <div class="grid2"><label class="field"><span>${t('first_name')}</span><input class="input" name="firstName" value="${esc(u.firstName)}" required></label><label class="field"><span>${t('last_name')}</span><input class="input" name="lastName" value="${esc(u.lastName || '')}"></label></div>
      <label class="field"><span>${t('quarter')}</span><input class="input" name="quarter" value="${esc(u.quarter || '')}" list="zl"><datalist id="zl">${ZONES.map(z => `<option value="${z}">`).join('')}</datalist></label>
      <label class="field"><span>${t('address')}</span><input class="input" name="address" value="${esc(u.address || '')}"></label>
      <button class="btn">${t('save')}</button></form>`);
  },
  help() {
    sheet(`<h2 style="font-size:20px">${t('help_guarantee')}</h2><p>${t('help_text')}</p>${helpCard(null)}<a class="btn" href="#/terms">${icon('file', 18)} ${t('read_terms')}</a>`);
  },
};
function keepText(r) {
  const f = document.querySelector('form[data-form="review"] textarea');
  if (f) r._rv.text = f.value;
}

export const forms = {
  search(fd) { go('search?q=' + encodeURIComponent(String(fd.get('q') || '').trim())); },
  address(fd) { D.address = String(fd.get('address') || '').trim() || D.address; close(); rerender(); },
  profile(fd) { Object.assign(me(), Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v).trim()]))); save(); close(); toast(t('saved')); },
  review() { actions['submit-review'](null, null, document.getElementById('app')); },
  chat(fd, form) {
    const text = String(fd.get('text') || '').trim();
    if (!text) return;
    const r = request(form.dataset.id);
    const uid = db.session.userId;
    const to = r.clientId === uid ? (r.artisanId || r.targetId) : r.clientId;
    if (!to) return toast(t('no_maalem_yet'));
    addMessage(r.id, uid, to, text);
    form.querySelector('input').value = '';
    save();
  },
};
