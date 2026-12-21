// Point d'entrée : connexion à la base, déclaration des écrans, lancement
import { db, savePrefs, onChange, onIncoming, onError, init, logout, request, me, sendLivePosition } from './store.js';
import { configured } from './backend.js';
import { applyLang, pickLang, t } from './i18n.js';
import { route, register, start, rerender, go } from './router.js';
import { icon } from './icons.js';
import { close, logo } from './ui.js';
import { toast } from './util.js';
import * as auth from './views/auth.js';
import * as client from './views/client.js';
import * as pro from './views/pro.js';
import { admin, actions as adminActions, forms as adminForms } from './views/admin.js';
import { sharedActions, sharedForms } from './views/shared.js';
import { terms } from './views/terms.js';

applyLang();
const app = document.getElementById('app');

// Écrans publics
route('welcome', auth.welcome, { guest: true });
route('login', auth.login, { guest: true });
route('otp', auth.otp, { guest: true });
route('signup/client', auth.signupClient, { guest: true });
route('signup/pro/:step', p => auth.signupPro(p.step), { guest: true });
// Client
route('home', client.home, { role: 'client' });
route('search', client.search, { role: 'client' });
route('cat/:id', client.cat, { role: 'client' });
route('artisan/:id', client.artisanProfile, { role: 'client' });
route('request/new', client.newRequest, { role: 'client' });
route('request/:id', client.track, { role: 'client' });
route('pay/:id', client.pay, { role: 'client' });
route('requests', client.requests, { role: 'client' });
route('messages', () => client.messages('client'), { role: 'client' });
route('profile', client.profile, { role: 'client' });
route('chat/:id', client.chat);
// Artisan
route('pro/pending', auth.proPending, { role: 'artisan' });
route('pro', pro.dashboard, { role: 'artisan' });
route('pro/request/:id', pro.incomingDetail, { role: 'artisan' });
route('pro/mission/:id', pro.mission, { role: 'artisan' });
route('pro/requests', pro.proRequests, { role: 'artisan' });
route('pro/earnings', pro.earnings, { role: 'artisan' });
route('pro/services', pro.services, { role: 'artisan' });
route('pro/profile', pro.proProfile, { role: 'artisan' });
route('pro/messages', () => client.messages('artisan'), { role: 'artisan' });
// Administration
route('admin', admin, { role: 'admin' });
route('terms', terms);

register(auth.actions, auth.forms);
register(client.actions, client.forms);
register(pro.actions, pro.forms);
register(adminActions, adminForms);
register(sharedActions, sharedForms);
register({
  lang: () => pickLang(),
  'set-lang'(el) { db.lang = el.dataset.v; savePrefs(); applyLang(); close(); rerender(); },
  async logout() {
    if (!confirm(t('logout_warning'))) return;
    stopGps();
    await logout();
    toast(t('logged_out'));
    go('welcome');
  },
});

// Erreurs d'envoi vers la base
onError(e => {
  const msg = String(e?.message || e || '');
  if (/duplicate|unique/i.test(msg) && /phone/i.test(msg)) toast(t('phone_used_elsewhere'), 6000);
  else if (/Failed to fetch|NetworkError|network/i.test(msg)) toast(t('offline_error'), 5000);
  else toast(t('server_error'), 5000);
});

// Nouvelle demande pour un artisan en ligne : vibration et message
onIncoming(list => {
  const a = db.artisans.find(x => x.userId === db.uid);
  if (!a?.online) return;
  try { navigator.vibrate?.([200, 100, 200]); } catch {}
  toast(t('incoming_toast'), 5000);
  try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); const o = ctx.createOscillator(); const g = ctx.createGain(); o.frequency.value = 880; g.gain.value = .08; o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + .25); } catch {}
});

// Partage de la position GPS de l'artisan pendant ses trajets
let gpsWatch = null, gpsReq = null;
function stopGps() { if (gpsWatch != null) navigator.geolocation.clearWatch(gpsWatch); gpsWatch = null; gpsReq = null; }
function syncGps() {
  if (db.session?.role !== 'artisan') return stopGps();
  const r = db.requests.find(x => x.artisanId === db.uid && x.status === 'enroute');
  if (!r) return stopGps();
  if (gpsReq === r.id) return;
  stopGps();
  if (!navigator.geolocation) { window.__gps = 'denied'; return; }
  gpsReq = r.id;
  gpsWatch = navigator.geolocation.watchPosition(
    p => { window.__gps = 'ok'; const rr = request(gpsReq); if (rr) sendLivePosition(rr, [p.coords.latitude, p.coords.longitude]); },
    () => { window.__gps = 'denied'; },
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
}

function setupScreen() {
  app.innerHTML = `<div class="splash"><div class="pattern"></div>
    <div class="brand" style="color:#fff">${logo(44)}<b>maalem</b></div><div style="flex:1"></div>
    <div class="col gap16"><h1 style="font-size:28px">${t('setup_title')}</h1><p style="opacity:.9">${t('setup_text')}</p></div></div>`;
}

(async function boot() {
  if (!configured) return setupScreen();
  app.innerHTML = `<div class="splash" style="align-items:center;justify-content:center"><div class="pattern"></div>${logo(84)}<p style="opacity:.85">${t('loading')}</p></div>`;
  try { await init(); }
  catch (e) {
    console.error(e);
    app.innerHTML = `<div class="splash" style="justify-content:center"><div class="pattern"></div><h1 style="font-size:26px">${t('connect_error')}</h1><p style="opacity:.9">${t('connect_error_text')}</p><button class="btn amber" onclick="location.reload()">${t('retry')}</button></div>`;
    return;
  }
  onChange(() => { syncGps(); rerender(); });
  syncGps();
  // Retour de la vérification d'identité (Didit renvoie vers /?kyc=done&...)
  const back = new URLSearchParams(location.search);
  if ((back.get('kyc') || '').startsWith('done') || back.has('verificationSessionId')) {
    history.replaceState(null, '', location.pathname + '#/pro/pending');
    start();
    if (db.uid) auth.kycCheck(true);
    return;
  }
  start();
})();

// Application installable et utilisable hors ligne
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
