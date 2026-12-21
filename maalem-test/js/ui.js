// Morceaux d'interface réutilisés par tous les écrans
import { t, lang } from './i18n.js';
import { icon } from './icons.js';
import { esc, initials } from './util.js';
import { db, unreadFor, category } from './store.js';
import { LOGO_ON_GREEN, LOGO_ON_LIGHT } from './logo.js';

export const logo = (size = 40, light = false) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true">${light ? LOGO_ON_LIGHT : LOGO_ON_GREEN}</svg>`;

export function brand(color = '#fff', size = 40) {
  return `<div class="brand" style="color:${color}">${logo(size, color !== '#fff')}<b>maalem</b><i></i><span class="ar" lang="ar">معلم</span></div>`;
}

export function langBtn(dark = false) {
  const labels = { fr: 'FR', en: 'EN', ar: 'دارجة' };
  return `<button class="lang ${dark ? 'dark-text' : ''}" data-act="lang" aria-label="${t('change_lang')}">${icon('globe', 15)} ${labels[lang()]}</button>`;
}

export function topbar(title, sub = '', back = 'back', right = '') {
  return `<header class="topbar">
    ${back ? `<button class="icon-btn" data-act="${back === 'back' ? 'back' : 'go'}" ${back !== 'back' ? `data-to="${back}"` : ''} aria-label="${t('back')}">${icon('back', 22, 'class="flip"')}</button>` : ''}
    <div class="grow"><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${right}
  </header>`;
}
export const steps = (n, total) => `<div class="steps">${Array.from({ length: total }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>`;

export function tabbar(role, active) {
  const uid = db.session?.userId;
  const unread = uid ? unreadFor(uid) : 0;
  const tabs = role === 'artisan'
    ? [['pro', 'home', t('tab_home')], ['pro/requests', 'list', t('tab_requests')], ['pro/earnings', 'wallet', t('tab_earnings')], ['pro/profile', 'user', t('tab_profile')]]
    : [['home', 'home', t('tab_home')], ['requests', 'list', t('tab_my_requests')], ['messages', 'chat', t('tab_messages')], ['profile', 'user', t('tab_profile')]];
  return `<nav class="tabbar">${tabs.map(([to, ic, label]) =>
    `<a href="#/${to}" class="${active === to ? 'on' : ''}">${icon(ic, 22)}<span>${label}</span>${to === 'messages' && unread ? `<span class="dot">${unread}</span>` : ''}</a>`).join('')}</nav>`;
}

export function avatar(u, cls = '') {
  if (u?.photo) return `<div class="av ${cls}" style="background-image:url('${u.photo}')"></div>`;
  return `<div class="av ${cls}">${esc(initials(`${u?.firstName || ''} ${u?.lastName || ''}`))}</div>`;
}
export function stars(n, size = 14) {
  return `<span class="stars">${Array.from({ length: 5 }, (_, i) => `<span style="opacity:${i < Math.round(n) ? 1 : .25}">${icon('star', size)}</span>`).join('')}</span>`;
}
export const catName = id => t('cat_' + id);
export const problemName = p => t('pb_' + p);
export function slotName(s) {
  if (!s) return '';
  if (s === 'asap') return t('slot_asap');
  const m = /^(\d{4}-\d{2}-\d{2})\|([0-2])$/.exec(s);
  if (!m) return t('slot_' + s);
  const [y, mo, d] = m[1].split('-').map(Number);
  const date = new Date(y, mo - 1, d);
  const loc = lang() === 'en' ? 'en-GB' : lang() === 'ar' ? 'ar-MA' : 'fr-FR';
  return date.toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' + t(['morning', 'afternoon', 'evening'][Number(m[2])]) + ' ' + ['8h–12h', '14h–18h', '18h–21h'][Number(m[2])];
}
export const catIcon = (id, s = 22) => icon(category(id)?.icon || 'dots', s);

export function statusBadge(s) {
  const cls = { searching: 'soft-amber', assigned: '', quote: 'blue', confirmed: '', enroute: 'soft-amber', arrived: '', working: '', done: 'amber', closed: 'gray', cancelled: 'red', refused: 'red' }[s] || 'gray';
  return `<span class="badge ${cls}">${t('st_' + s)}</span>`;
}

export function timeline(r) {
  const catering = category(r.category)?.catering;
  const order = catering ? ['searching', 'assigned', 'quote', 'confirmed', 'done', 'closed'] : ['searching', 'assigned', 'quote', 'confirmed', 'enroute', 'arrived', 'working', 'done', 'closed'];
  const idx = order.indexOf(r.status);
  const when = s => {
    const e = [...r.timeline].reverse().find(x => x.s === s);
    return e ? new Date(e.at).toLocaleTimeString(lang() === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
  };
  return `<div class="timeline">${order.map((s, i) => {
    const state = i < idx ? '' : i === idx ? 'now' : 'todo';
    const key = catering && s === 'confirmed' ? 'tl_confirmed_c' : 'tl_' + s;
    return `<div class="tl ${state}"><i class="pt"></i><div><b>${t(key)}</b><span>${i <= idx ? when(s) : ''}</span></div></div>`;
  }).join('')}</div>`;
}

export function empty(ic, text, cta = '') {
  return `<div class="empty">${icon(ic, 48)}<p>${text}</p>${cta}</div>`;
}

export function sheet(html) {
  close();
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog"><div class="grab"></div>${html}</div>`;
  bg.addEventListener('click', e => { if (e.target === bg) close(); });
  document.body.appendChild(bg);
  return bg;
}
export function close() { document.querySelectorAll('.sheet-bg').forEach(n => n.remove()); }
export const fmtTime = at => new Date(at).toLocaleTimeString(lang() === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' });
export const fmtDate = at => new Date(at).toLocaleDateString(lang() === 'en' ? 'en-GB' : lang() === 'ar' ? 'ar-MA' : 'fr-FR', { day: 'numeric', month: 'short' });
