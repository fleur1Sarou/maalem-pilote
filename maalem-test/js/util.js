// Petites fonctions partagées
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export const uid = (p = '') => p + Math.random().toString(36).slice(2, 9);
export const now = () => Date.now();
export const initials = (name = '') => name.split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';

export function money(n) {
  const v = Math.round(Number(n) || 0);
  // Isolé (LRI…PDI) pour rester lisible dans le texte en arabe
  return '\u2066' + v.toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ') + ' MAD\u2069';
}

let toastTimer;
export function toast(msg, ms = 2600) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

// Réduit une photo choisie pour la stocker dans le navigateur
export function readImage(file, max = 900) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('no file'));
    const fr = new FileReader();
    fr.onerror = reject;
    fr.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.78));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

// Distance en km entre deux points
export function km(a, b) {
  const R = 6371, r = x => x * Math.PI / 180;
  const dLat = r(b[0] - a[0]), dLng = r(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Trajet « à la manière des rues » : segments en escalier entre deux points
export function makeRoute(from, to) {
  const pts = [from];
  const steps = 4;
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    const prev = pts[pts.length - 1];
    const lat = from[0] + (to[0] - from[0]) * f + (i % 2 ? 0.0012 : -0.0008);
    pts.push([lat, prev[1]]);
    pts.push([lat, from[1] + (to[1] - from[1]) * f]);
  }
  pts.push([to[0], pts[pts.length - 1][1]]);
  pts.push(to);
  return pts;
}
export function pointAlong(route, t) {
  const seg = [];
  let total = 0;
  for (let i = 1; i < route.length; i++) { const d = km(route[i - 1], route[i]); seg.push(d); total += d; }
  let target = total * Math.max(0, Math.min(1, t));
  for (let i = 0; i < seg.length; i++) {
    if (target <= seg[i] || i === seg.length - 1) {
      const f = seg[i] ? Math.min(1, target / seg[i]) : 1;
      const a = route[i], b = route[i + 1];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    target -= seg[i];
  }
  return route[route.length - 1];
}
export function routeKm(route) {
  let t = 0; for (let i = 1; i < route.length; i++) t += km(route[i - 1], route[i]); return t;
}
