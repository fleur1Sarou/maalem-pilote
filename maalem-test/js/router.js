// Navigation par l'adresse (#/...) et gestion des clics et formulaires
import { db, artisan } from './store.js';
import { destroyMap, destroyExtraMaps } from './map.js';
import { close } from './ui.js';

const routes = [];
const actions = {};
const forms = {};
let current = null;
let liveTimer = null;

export function route(pattern, view, opts = {}) {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ re, keys, view, ...opts });
}
export function register(a = {}, f = {}) { Object.assign(actions, a); Object.assign(forms, f); }

export function go(path) {
  const target = '#/' + path.replace(/^#?\/?/, '');
  if (location.hash === target) rerender(); else location.hash = target;
  return { html: '' };
}
export const path = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('?')[0];
export const query = () => new URLSearchParams(location.hash.split('?')[1] || '');

function homeFor() {
  const s = db.session;
  if (!s) return 'welcome';
  if (s.role === 'admin') return 'admin';
  if (s.role === 'artisan') return artisan(s.userId)?.status === 'approved' ? 'pro' : 'pro/pending';
  return 'home';
}

export function rerender(keepScroll = true) {
  const app = document.getElementById('app');
  const p = path();
  if (!p) { location.replace('#/' + homeFor()); return; }
  let match = null, params = {};
  for (const r of routes) {
    const m = p.match(r.re);
    if (m) { match = r; r.keys.forEach((k, i) => params[k] = m[i + 1]); break; }
  }
  if (!match) { location.replace('#/' + homeFor()); return; }
  // Contrôle d'accès par rôle
  const s = db.session;
  if (match.role && (!s || (match.role !== s.role))) { location.replace('#/' + (s ? homeFor() : 'welcome')); return; }
  if (match.guest && s) { location.replace('#/' + homeFor()); return; }

  const sameView = current && current.p === p;
  const scrollers = sameView && keepScroll ? [...app.querySelectorAll('.scroll,.chat')].map(n => n.scrollTop) : null;
  // Garde ce que la personne est en train de taper
  const typed = {};
  let focusName = null;
  if (sameView) {
    app.querySelectorAll('input[name],textarea[name],select[name]').forEach(n => { if (n.type !== 'file' && n.type !== 'radio' && n.type !== 'checkbox') typed[n.name] = n.value; });
    focusName = document.activeElement?.name || null;
  }
  const out = match.view(params) || {};
  if (out.html === '') return; // redirection en cours
  current?.out?.cleanup?.();
  destroyMap();
  destroyExtraMaps();
  close();
  app.className = out.wide ? 'wide' : '';
  app.innerHTML = out.html + (out.extra || '');
  current = { p, out };
  if (scrollers) app.querySelectorAll('.scroll,.chat').forEach((n, i) => { if (scrollers[i] != null) n.scrollTop = scrollers[i]; });
  else window.scrollTo(0, 0);
  if (sameView) {
    app.querySelectorAll('input[name],textarea[name],select[name]').forEach(n => { if (n.name in typed && n.type !== 'file') n.value = typed[n.name]; });
    if (focusName) app.querySelector(`[name="${focusName}"]`)?.focus();
  }
  out.after?.(app);
  clearInterval(liveTimer);
  if (out.live) liveTimer = setInterval(() => out.live(app), 1000);
}

export function start() {
  window.addEventListener('hashchange', () => rerender(false));
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const name = el.dataset.act;
    if (name === 'back') { e.preventDefault(); history.length > 1 ? history.back() : go(homeFor()); return; }
    if (name === 'go') { e.preventDefault(); go(el.dataset.to); return; }
    const fn = actions[name];
    if (fn) { e.preventDefault(); fn(el, e, document.getElementById('app')); }
  });
  document.addEventListener('submit', e => {
    const form = e.target.closest('form[data-form]');
    if (!form) return;
    e.preventDefault();
    const fn = forms[form.dataset.form];
    if (fn) fn(new FormData(form), form, e.submitter);
  });
  rerender(false);
}
export const homePath = homeFor;
