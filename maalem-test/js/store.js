// Données de l'application, partagées entre tous les téléphones via Supabase.
// Les écrans lisent et modifient l'objet `db` ; `save()` envoie les changements à la base,
// et les changements faits par les autres arrivent en direct (temps réel).
import { getClient } from './backend.js';
import * as CFG from './config.js';
export const KYC_ENABLED = !!CFG.KYC_ENABLED;
export const SUPPORT_WHATSAPP = CFG.SUPPORT_WHATSAPP || '';
export const EMAILS_ENABLED = CFG.EMAILS_ENABLED !== false;
import { km } from './util.js';

export const HOME = [33.5862, -7.6326]; // Maârif, Casablanca (position par défaut)
export const DIAG_FEE = 0; // plus de frais de diagnostic : le devis est fait avant le déplacement
export const COMMISSION = 0.10; // 10 % sur chaque prestation
export const DEPOSIT = 0.30;
export const BLOCK_LIMIT = 500;

export const CATEGORIES = [
  { id: 'plomberie', icon: 'drop', problems: ['fuite', 'debouchage', 'chauffe_eau', 'robinet', 'installation'] },
  { id: 'electricite', icon: 'zap', problems: ['panne', 'prise', 'disjoncteur', 'eclairage', 'installation'] },
  { id: 'menuiserie', icon: 'hammer', problems: ['porte', 'placard', 'meuble', 'fenetre'] },
  { id: 'peinture', icon: 'brush', problems: ['piece', 'facade', 'retouche', 'humidite'] },
  { id: 'clim', icon: 'snow', problems: ['entretien', 'recharge', 'pose', 'panne'] },
  { id: 'serrurerie', icon: 'key', problems: ['claquee', 'cylindre', 'blindage'] },
  { id: 'cuisine', icon: 'chef', problems: ['ftour', 'fete', 'mariage', 'aqiqa', 'patisserie'], catering: true },
  { id: 'menage', icon: 'sparkle', problems: ['regulier', 'grand', 'apres_travaux'] },
];
// Position approximative de chaque quartier (quand le GPS n'est pas utilisé)
export const ZONE_POS = {
  'Maârif': [33.5862, -7.6326], 'Gauthier': [33.5915, -7.6290], 'Bourgogne': [33.5975, -7.6370], 'Anfa': [33.5880, -7.6560],
  'Racine': [33.5900, -7.6420], 'Hay Hassani': [33.5610, -7.6650], 'Aïn Sebaâ': [33.6050, -7.5350], 'Sidi Maârouf': [33.5330, -7.6430],
  'Oulfa': [33.5560, -7.6800], 'Bernoussi': [33.6080, -7.5000], 'Centre-ville': [33.5950, -7.6190], 'Hay Mohammadi': [33.5960, -7.5650],
};
export const ZONES = Object.keys(ZONE_POS);
export const PERIODS = [[8, 12], [14, 18], [18, 21]]; // matin, après-midi, soir
// Créneau = 'AAAA-MM-JJ|0..2' ou 'asap'
export const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function nextDays(n = 7) { const out = []; const d = new Date(); for (let i = 0; i < n; i++) { const x = new Date(d); x.setDate(d.getDate() + i); out.push(x); } return out; }
export function slotFits(avail, urgent, slot) {
  if (!slot) return true;
  if (slot === 'asap') return urgent !== false;
  const m = /^(\d{4}-\d{2}-\d{2})\|([0-2])$/.exec(slot);
  if (!m) return true;
  const [y, mo, da] = m[1].split('-').map(Number);
  const dow = (new Date(y, mo - 1, da).getDay() + 6) % 7;
  return !avail || !!(avail[dow] && avail[dow][Number(m[2])]);
}

// ---------- Cache local ----------
const PREFS = 'maalem-prefs';
const prefs = (() => { try { return JSON.parse(localStorage.getItem(PREFS)) || {}; } catch { return {}; } })();
export const db = {
  users: [], artisans: [], requests: [], messages: [], reviews: [], ads: [], feedback: [], live: {}, stats: {},
  session: null, lang: prefs.lang || null, uid: null, ready: false,
};
export function savePrefs() { try { localStorage.setItem(PREFS, JSON.stringify({ lang: db.lang })); } catch {} }

const listeners = new Set();
export function onChange(f) { listeners.add(f); }
const notify = () => listeners.forEach(f => f());
let incomingHandler = null;
export function onIncoming(f) { incomingHandler = f; }

let sb = null;
const ms = v => (v ? new Date(v).getTime() : null);
const iso = v => (v ? new Date(v).toISOString() : null);
const pos = (lat, lng) => (lat != null && lng != null ? [lat, lng] : null);

// ---------- Conversion ligne de la base <-> objet de l'application ----------
const M = {
  profiles: {
    pk: 'id',
    from: r => ({ id: r.id, role: r.role, email: r.email || '', photo: r.photo || null, phone: r.phone, firstName: r.first_name, lastName: r.last_name || '', email: r.email || '', city: r.city || '', quarter: r.quarter || '', address: r.address || '', hint: r.hint || '', pos: pos(r.lat, r.lng), createdAt: ms(r.created_at) }),
    to: u => ({ id: u.id, role: u.role, email: u.email || null, photo: u.photo || null, phone: u.phone, first_name: u.firstName, last_name: u.lastName || null, city: u.city || null, quarter: u.quarter || null, address: u.address || null, hint: u.hint || null, lat: u.pos?.[0] ?? null, lng: u.pos?.[1] ?? null }),
    list: () => db.users,
    mine: u => u.id === db.uid,
  },
  artisans: {
    pk: 'user_id',
    from: r => ({ userId: r.user_id, status: r.status, trades: r.trades || [], zones: r.zones || [], experience: r.experience, bio: r.bio || '', online: r.online, urgent: r.urgent, pos: pos(r.lat, r.lng), avail: r.avail || [[1, 1, 0], [1, 1, 0], [1, 1, 0], [1, 1, 0], [1, 1, 0], [1, 1, 0], [0, 0, 0]], works: r.works || [], rejectReason: r.reject_reason, commissionSettled: r.commission_settled || 0, radiusKm: r.radius_km || 15, createdAt: ms(r.created_at), services: [], cni: null }),
    to: a => ({ user_id: a.userId, status: a.status, trades: a.trades, zones: a.zones, experience: a.experience || null, bio: a.bio || null, online: !!a.online, urgent: !!a.urgent, lat: a.pos?.[0] ?? null, lng: a.pos?.[1] ?? null, avail: a.avail, works: a.works || [], reject_reason: a.rejectReason || null, commission_settled: a.commissionSettled || 0, radius_km: a.radiusKm || 15 }),
    list: () => db.artisans,
    mine: a => a.userId === db.uid || isAdmin(),
  },
  artisan_private: {
    pk: 'user_id',
    to: a => ({ user_id: a.userId, cni_number: a.cni.number, cni_expiry: a.cni.expiry, cni_front: a.cni.recto, cni_back: a.cni.verso, selfie: a.cni.selfie }),
    list: () => db.artisans.filter(a => a.cni && a.cni.number != null && a.userId === db.uid),
    mine: () => true,
  },
  services: {
    pk: 'id',
    to: s => ({ id: s.id, artisan_id: s.artisanId, title: s.title, description: s.desc || null, price: s.price, photo: s.photo || null }),
    list: () => db.artisans.flatMap(a => a.services || []),
    mine: s => s.artisanId === db.uid,
    noUpdate: true,
  },
  requests: {
    pk: 'id',
    from: r => ({ id: r.id, clientId: r.client_id, targetId: r.target_id, artisanId: r.artisan_id, category: r.category, problems: r.problems || [], desc: r.description || '', photos: r.photos || [], address: r.address || '', pos: pos(r.lat, r.lng) || HOME, slot: r.slot, date: r.event_date, guests: r.guests, service: r.service, status: r.status, statusAt: ms(r.status_at), enrouteAt: ms(r.enroute_at), timeline: r.timeline || [], quote: r.quote, deposit: r.deposit || 0, paidRest: r.paid_rest || 0, payMethod: r.pay_method, after: r.after_photo, cancelReason: r.cancel_reason || '', cancelledBy: r.cancelled_by || null, refuseReason: r.refuse_reason || '', declined: r.declined || [], distance: r.distance, createdAt: ms(r.created_at), review: null }),
    to: r => ({ id: r.id, client_id: r.clientId, target_id: r.targetId || null, category: r.category, problems: r.problems, description: r.desc || null, photos: r.photos || [], address: r.address, lat: r.pos?.[0] ?? null, lng: r.pos?.[1] ?? null, slot: r.slot || null, event_date: r.date || null, guests: r.guests ? Number(r.guests) : null, service: r.service || null, status: r.status, status_at: iso(r.statusAt), enroute_at: iso(r.enrouteAt), timeline: r.timeline, quote: r.quote || null, deposit: r.deposit || 0, paid_rest: r.paidRest || 0, pay_method: r.payMethod || null, after_photo: r.after || null, cancel_reason: r.cancelReason || null, cancelled_by: r.cancelledBy || null, refuse_reason: r.refuseReason || null, distance: r.distance ?? null }),
    list: () => db.requests,
    mine: r => r.clientId === db.uid || r.artisanId === db.uid || isAdmin(),
  },
  messages: {
    pk: 'id',
    from: m => ({ id: m.id, req: m.request_id, from: m.from_id, to: m.to_id, text: m.body, kind: m.kind, read: m.read, at: ms(m.created_at) }),
    to: m => ({ id: m.id, request_id: m.req, from_id: m.from, to_id: m.to, body: m.text, kind: m.kind || 'text', read: !!m.read }),
    list: () => db.messages,
    mine: m => m.from === db.uid || m.to === db.uid,
  },
  ads: {
    pk: 'id',
    from: r => ({ id: r.id, title: r.title, body: r.body || '', image: r.image, link: r.link || '', color: r.color || '#0E5A4A', active: r.active, sort: r.sort || 0 }),
    to: a => ({ id: a.id, title: a.title, body: a.body || null, image: a.image || null, link: a.link || null, color: a.color || '#0E5A4A', active: !!a.active, sort: a.sort || 0 }),
    list: () => db.ads,
    mine: () => isAdmin(),
  },
  reviews: {
    pk: 'id',
    from: r => ({ id: r.id, req: r.request_id, artisanId: r.artisan_id, clientId: r.client_id, clientName: r.client_name || '', stars: r.stars, tags: r.tags || [], text: r.body || '', tip: r.tip || 0, at: ms(r.created_at) }),
    to: r => ({ id: r.id, request_id: r.req, artisan_id: r.artisanId, client_id: r.clientId, client_name: r.clientName || null, stars: r.stars, tags: r.tags || [], body: r.text || null, tip: r.tip || 0 }),
    list: () => db.reviews,
    mine: r => r.clientId === db.uid,
    noUpdate: true,
  },
};
const ORDER = ['profiles', 'artisans', 'artisan_private', 'services', 'requests', 'messages', 'reviews', 'ads'];

// Dernier état connu de chaque ligne dans la base, pour n'envoyer que ce qui change
const snap = new Map();
const keyOf = (t, row) => t + ':' + row[M[t].pk];
function remember(t, obj) { const row = M[t].to(obj); snap.set(keyOf(t, row), JSON.stringify(row)); }

// ---------- Envoi des changements ----------
let queue = Promise.resolve();
export function save(silent = false) {
  if (!silent) notify();
  queue = queue.then(push, push);
  return queue;
}
async function push() {
  const errors = [];
  if (!sb || !db.uid) return errors;
  for (const t of ORDER) {
    const conf = M[t];
    for (const obj of conf.list()) {
      if (!conf.mine(obj)) continue;
      const row = conf.to(obj);
      const k = keyOf(t, row), json = JSON.stringify(row), prev = snap.get(k);
      if (prev === json) continue;
      let res;
      if (prev === undefined) res = await sb.from(t).insert(row);
      else if (conf.noUpdate) { snap.set(k, json); continue; }
      else {
        const old = JSON.parse(prev), patch = {};
        for (const f in row) if (JSON.stringify(row[f]) !== JSON.stringify(old[f])) patch[f] = row[f];
        res = await sb.from(t).update(patch).eq(conf.pk, row[conf.pk]);
      }
      snap.set(k, json);
      if (res?.error) { console.warn(t, res.error); errors.push(res.error); }
    }
  }
  if (errors.length) { reportError(errors[0]); await reloadAll(); }
  return errors;
}
let errorHandler = () => {};
export function onError(f) { errorHandler = f; }
function reportError(e) { errorHandler(e); }

export async function removeAd(id) {
  db.ads = db.ads.filter(a => a.id !== id); snap.delete('ads:' + id); notify();
  const { error } = await sb.from('ads').delete().eq('id', id);
  if (error) reportError(error);
}
export async function removeService(id) {
  for (const a of db.artisans) a.services = (a.services || []).filter(s => s.id !== id);
  snap.delete('services:' + id);
  notify();
  const { error } = await sb.from('services').delete().eq('id', id);
  if (error) reportError(error);
}

// ---------- Chargement depuis la base ----------
async function fetchAll(table) {
  const { data, error } = await sb.from(table).select('*');
  if (error) { console.warn(table, error); return null; }
  return data;
}
const keepLocal = (oldList, newList, pk) => {
  const prev = new Map(oldList.map(o => [o[pk], o]));
  for (const n of newList) { const o = prev.get(n[pk]); if (o) for (const k in o) if (k[0] === '_') n[k] = o[k]; }
  return newList;
};

const loaders = {
  async profiles() {
    const rows = await fetchAll('profiles'); if (!rows) return;
    db.users = rows.map(M.profiles.from); db.users.forEach(u => remember('profiles', u));
  },
  async artisans() {
    const rows = await fetchAll('artisans'); if (!rows) return;
    const list = keepLocal(db.artisans, rows.map(M.artisans.from), 'userId');
    const services = (await fetchAll('services')) || [];
    const priv = (await fetchAll('artisan_private')) || [];
    for (const a of list) {
      a.services = services.filter(s => s.artisan_id === a.userId).map(s => ({ id: s.id, artisanId: s.artisan_id, title: s.title, desc: s.description || '', price: s.price, photo: s.photo }));
      const p = priv.find(x => x.user_id === a.userId);
      if (p) a.cni = { number: p.cni_number, expiry: p.cni_expiry, recto: p.cni_front, verso: p.cni_back, selfie: p.selfie, kycStatus: p.kyc_status, kyc: p.kyc_result };
    }
    db.artisans = list;
    for (const a of list) {
      remember('artisans', a);
      a.services.forEach(s => remember('services', s));
      if (a.cni && a.cni.number != null) remember('artisan_private', a);
    }
  },
  async requests() {
    const rows = await fetchAll('requests'); if (!rows) return;
    const before = new Set(db.requests.map(r => r.id));
    db.requests = keepLocal(db.requests, rows.map(M.requests.from), 'id');
    db.requests.forEach(r => remember('requests', r));
    attachReviews();
    if (db.ready && incomingHandler && db.session?.role === 'artisan') {
      const fresh = db.requests.filter(r => r.status === 'searching' && !before.has(r.id) && r.clientId !== db.uid);
      if (fresh.length) incomingHandler(fresh);
    }
  },
  async messages() {
    const rows = await fetchAll('messages'); if (!rows) return;
    db.messages = rows.map(M.messages.from).sort((a, b) => a.at - b.at); db.messages.forEach(m => remember('messages', m));
  },
  async feedback() {
    const rows = await fetchAll('feedback'); if (!rows) return;
    db.feedback = rows.map(f => ({ id: f.id, req: f.request_id, userId: f.user_id, role: f.role, nps: f.nps, text: f.body || '', at: ms(f.created_at) }));
  },
  async reviews() {
    const rows = await fetchAll('reviews'); if (!rows) return;
    db.reviews = rows.map(M.reviews.from); db.reviews.forEach(r => remember('reviews', r)); attachReviews();
  },
  async ads() {
    const rows = await fetchAll('ads'); if (!rows) return;
    db.ads = rows.map(M.ads.from).sort((a, b) => a.sort - b.sort); db.ads.forEach(a => remember('ads', a));
  },
  async live_positions() {
    const rows = await fetchAll('live_positions'); if (!rows) return;
    db.live = Object.fromEntries(rows.map(p => [p.request_id, { pos: [p.lat, p.lng], at: ms(p.updated_at) }]));
  },
  async stats() {
    const { data } = await sb.rpc('public_stats');
    db.stats = Object.fromEntries((data || []).map(s => [s.artisan_id, s]));
  },
};
function attachReviews() { for (const r of db.requests) { const rv = db.reviews.find(x => x.req === r.id); r.review = rv ? { stars: rv.stars, tags: rv.tags, text: rv.text, tip: rv.tip } : null; } }

function computeStats() {
  const startDay = new Date(); startDay.setHours(0, 0, 0, 0);
  const startWeek = new Date(startDay); startWeek.setDate(startWeek.getDate() - ((startWeek.getDay() + 6) % 7));
  for (const a of db.artisans) {
    const revs = db.reviews.filter(r => r.artisanId === a.userId);
    a.reviewsCount = revs.length;
    a.rating = revs.length ? Math.round(revs.reduce((s, r) => s + r.stars, 0) / revs.length * 10) / 10 : 0;
    const st = db.stats[a.userId] || {};
    a.missions = st.missions || 0;
    a.accepted = (st.taken || 0) + (st.declined || 0) ? Math.round((st.taken || 0) / ((st.taken || 0) + (st.declined || 0)) * 100) : 100;
    // Gains et commissions (visibles par l'artisan lui-même et l'administration)
    let today = 0, week = 0, owed = 0;
    for (const r of db.requests) {
      if (r.artisanId !== a.userId) continue;
      const end = [...r.timeline].reverse().find(e => e.s === 'closed' || e.s === 'refused');
      if (!end) continue;
      if (r.status === 'refused') continue;
      const total = quoteTotal(r.quote);
      const gain = Math.round(total * (1 - COMMISSION)) + (r.review?.tip || 0);
      if (end.at >= startDay.getTime()) today += gain;
      if (end.at >= startWeek.getTime()) week += gain;
      if (r.status === 'closed' && r.payMethod === 'cash') owed += Math.round(total * COMMISSION);
    }
    a.earningsToday = today; a.earningsWeek = week;
    a.commissionDue = Math.max(0, owed - (a.commissionSettled || 0));
  }
}
function refreshSession() {
  const p = db.users.find(u => u.id === db.uid);
  db.session = p ? { userId: p.id, role: p.role } : null;
}

export async function reloadAll() {
  if (!db.uid) return;
  await loaders.profiles();
  await Promise.all([loaders.artisans(), loaders.messages(), loaders.reviews(), loaders.ads(), loaders.live_positions(), loaders.stats(), loaders.feedback()]);
  await loaders.requests();
  computeStats(); refreshSession();
}

// ---------- Temps réel ----------
let channel = null, pending = new Set(), timer = null;
const RELOAD = { profiles: ['profiles'], artisans: ['artisans', 'stats'], services: ['artisans'], artisan_private: ['artisans'], requests: ['requests', 'stats', 'profiles'], messages: ['messages'], reviews: ['reviews'], live_positions: ['live_positions'], ads: ['ads'] };
function schedule(table) {
  (RELOAD[table] || [table]).forEach(t => pending.add(t));
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const todo = [...pending]; pending = new Set();
    await queue; // on attend que nos propres envois soient partis
    if (todo.includes('profiles')) await loaders.profiles();
    await Promise.all(todo.filter(t => t !== 'profiles' && t !== 'requests').map(t => loaders[t]?.()));
    if (todo.includes('requests')) await loaders.requests();
    computeStats(); refreshSession(); notify();
  }, 250);
}
function subscribe() {
  if (channel) sb.removeChannel?.(channel);
  channel = sb.channel('maalem-' + db.uid);
  for (const t of ['profiles', 'artisans', 'services', 'requests', 'messages', 'reviews', 'live_positions', 'ads']) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => schedule(t));
  }
  channel.subscribe();
}
// Filet de sécurité si le temps réel se coupe (réseau mobile) : on recharge toutes les 30 s
setInterval(() => { if (db.uid && document.visibilityState === 'visible') schedule('requests'); }, 30000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && db.uid) ['requests', 'messages', 'artisans'].forEach(schedule); });

// ---------- Connexion ----------
export async function init() {
  sb = await getClient();
  const { data } = await sb.auth.getSession();
  db.uid = data?.session?.user?.id || null;
  db.email = data?.session?.user?.email || null;
  if (db.uid) { await reloadAll(); subscribe(); }
  db.ready = true;
}
// Connexion par code envoyé par e-mail (Supabase Auth)
export async function sendEmailCode(email) {
  const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  return error || null;
}
export async function verifyEmailCode(email, token) {
  const { data, error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
  if (error) return error;
  db.uid = data.user.id;
  db.email = data.user.email;
  await reloadAll(); subscribe();
  return null;
}
export const authEmail = () => db.email || '';
export async function signInPassword(email, password) {
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return error;
  db.uid = data.user.id; db.email = data.user.email;
  await reloadAll(); subscribe();
  return null;
}
export async function setPassword(password) {
  const { error } = await sb.auth.updateUser({ password });
  return error || null;
}
// Appel d'une fonction serveur Supabase (vérification d'identité)
export async function callFunction(name, body = {}) {
  try {
    const { data, error } = await sb.functions.invoke(name, { body });
    if (error) {
      let detail = null;
      try { detail = await error.context?.json?.(); } catch {}
      return { error: detail?.error || error.message || 'error' };
    }
    return data || {};
  } catch (e) { return { error: String(e) }; }
}
export async function logout() {
  await queue;
  if (channel) sb.removeChannel?.(channel);
  channel = null;
  await sb.auth.signOut();
  Object.assign(db, { users: [], artisans: [], requests: [], messages: [], reviews: [], ads: [], live: {}, stats: {}, session: null, uid: null, email: null });
  snap.clear();
}
export function sessionFromProfile() { refreshSession(); computeStats(); }

// ---------- Actions qui passent par le serveur ----------
export async function acceptRequest(r, dist) {
  await queue;
  const { error } = await sb.rpc('accept_request', { rid: r.id, dist: dist ?? null });
  await loaders.requests(); await loaders.profiles(); computeStats(); notify();
  return !error;
}
export async function declineRequest(r) {
  await sb.rpc('decline_request', { rid: r.id });
  await loaders.requests(); notify();
}
export async function deleteUser(id) {
  const { error } = await sb.rpc('admin_delete_user', { uid: id });
  if (error) reportError(error);
  await reloadAll(); notify();
}
let lastLive = 0;
export async function sendLivePosition(r, p) {
  db.live[r.id] = { pos: p, at: Date.now() };
  if (Date.now() - lastLive < 8000) return;
  lastLive = Date.now();
  const { error } = await sb.from('live_positions').upsert({ request_id: r.id, artisan_id: db.uid, lat: p[0], lng: p[1], updated_at: new Date().toISOString() });
  if (error) console.warn('live', error);
}

// ---------- Raccourcis pour les écrans ----------
export const isAdmin = () => db.session?.role === 'admin';
export const me = () => db.users.find(u => u.id === db.uid) || null;
export const user = id => db.users.find(u => u.id === id) || { id, firstName: '—', lastName: '', phone: '' };
export const artisan = id => db.artisans.find(a => a.userId === id);
export const request = id => db.requests.find(r => r.id === id);
export const fullName = u => u ? `${u.firstName} ${u.lastName || ''}`.trim() : '';
export const shortName = u => u ? `${u.firstName} ${(u.lastName || '')[0] || ''}.`.replace(/ \.$/, '') : '';
export const category = id => CATEGORIES.find(c => c.id === id);
export const posOfArtisan = a => a?.pos || ZONE_POS[a?.zones?.[0]] || HOME;
export const zonePos = q => ZONE_POS[q] || HOME;

export function artisansFor(cat, from = HOME) {
  return db.artisans
    .filter(a => a.status === 'approved' && (!cat || a.trades.includes(cat)))
    .map(a => ({ ...a, dist: km(from, posOfArtisan(a)) }))
    .sort((x, y) => (y.online - x.online) || (x.dist - y.dist));
}
// Artisans qui correspondent : métier, en ligne, distance (rayon), disponibilité au créneau
export function matchingArtisans(cat, pos, slot) {
  return db.artisans.filter(a => a.status === 'approved' && a.online && a.trades.includes(cat)
    && km(pos || HOME, posOfArtisan(a)) <= (a.radiusKm || 15) && slotFits(a.avail, a.urgent, slot))
    .map(a => ({ ...a, dist: km(pos || HOME, posOfArtisan(a)) }))
    .sort((x, y) => (y.rating - x.rating) || (x.dist - y.dist));
}
// E-mails automatiques : envoyés par le serveur (fonction notify), sans bloquer l'application
export function notifyEvent(event, rid) {
  if (!EMAILS_ENABLED || !sb) return;
  sb.functions.invoke('notify', { body: { event, rid } }).catch(() => {});
}
// Questionnaire de fin de mission
export async function sendFeedback(rid, role, nps, text) {
  const row = { request_id: rid, user_id: db.uid, role, nps, body: text || null };
  const { error } = await sb.from('feedback').insert(row);
  if (!error) db.feedback.push({ id: newId(), req: rid, userId: db.uid, role, nps, text: text || '', at: Date.now() });
  return error || null;
}
export const myFeedback = rid => db.feedback.find(f => f.req === rid && f.userId === db.uid);
// Lien WhatsApp vers l'assistance, avec le numéro de la demande
export function waLink(text) {
  const n = String(SUPPORT_WHATSAPP).replace(/\D/g, '').replace(/^0/, '212');
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : '';
}
// Export complet de ce que l'administration voit (sauvegarde)
export async function exportAll() {
  const out = { exported_at: new Date().toISOString() };
  for (const t of ['profiles', 'artisans', 'artisan_private', 'services', 'requests', 'messages', 'reviews', 'ads', 'feedback', 'mail_log']) {
    out[t] = (await fetchAll(t)) || [];
  }
  return out;
}
export function reviewsOf(id) { return db.reviews.filter(r => r.artisanId === id).sort((a, b) => b.at - a.at); }
export function messagesOf(reqId) { return db.messages.filter(m => m.req === reqId); }
export function unreadFor(userId) { return db.messages.filter(m => m.to === userId && !m.read).length; }

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16); }));
export { newId };
export function addMessage(req, from, to, text, kind = 'text') {
  if (!to) return;
  db.messages.push({ id: newId(), req, from, to, text, kind, at: Date.now(), read: false });
}
export function setStatus(r, s) {
  r.status = s; r.statusAt = Date.now();
  r.timeline = [...r.timeline, { s, at: Date.now() }];
}
export function createRequest(data) {
  const code = 'MLM-' + Math.random().toString(36).slice(2, 7).toUpperCase();
  const r = {
    id: code, clientId: db.uid, targetId: data.targetId || null, artisanId: null, category: data.category, problems: data.problems || [],
    desc: data.desc || '', photos: data.photos || [], address: data.address, pos: data.pos || HOME, slot: data.slot || null,
    date: data.date || null, guests: data.guests || null, service: data.service || null,
    status: 'searching', statusAt: Date.now(), enrouteAt: null, createdAt: Date.now(), timeline: [{ s: 'searching', at: Date.now() }],
    quote: null, deposit: 0, paidRest: 0, payMethod: null, after: null, declined: [], distance: null, review: null,
  };
  db.requests.push(r);
  return r;
}
export function makeQuote(r) {
  if (r.service) return { diagnosis: r.service.title + (r.service.desc ? ' — ' + r.service.desc : ''), labor: r.service.price, parts: 0, duration: '—' };
  return { diagnosis: '', labor: '', parts: 0, duration: '' };
}
export const quoteTotal = q => q ? (Number(q.labor) || 0) + (Number(q.parts) || 0) : 0;

// Position de l'artisan pour le suivi : GPS réel s'il est partagé, sinon sa position connue
export function livePos(r) {
  const l = db.live[r.id];
  if (l && Date.now() - l.at < 30 * 60000) return l.pos;
  return posOfArtisan(artisan(r.artisanId));
}
export const hasLiveGps = r => !!db.live[r.id] && Date.now() - db.live[r.id].at < 2 * 60000;
export function etaMin(r) { return Math.max(1, Math.round(km(livePos(r), r.pos) / 25 * 60) + 1); }
export function distanceKm(r) { return km(livePos(r), r.pos); }
