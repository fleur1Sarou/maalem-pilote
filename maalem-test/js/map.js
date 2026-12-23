const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
// Carte de suivi : Leaflet + OpenStreetMap si disponible, sinon un plan dessiné.
// Affiche la maison du client, l'artisan et une ligne entre les deux, mise à jour en direct.
import { icon } from './icons.js';

let current = null;
export function destroyMap() { if (current) { try { current.destroy(); } catch {} current = null; } }

export function mountMap(el, opts) {
  destroyMap();
  if (!el) return null;
  current = window.L ? leafletMap(el, opts) : svgMap(el, opts);
  const ctrl = {
    update: (...a) => current?.update(...a),
    recenter: () => current?.recenter(),
    destroy: () => destroyMap(),
  };
  return ctrl;
}

const artIcon = label => `<div class="pin-art">${label}</div>`;
const homeIcon = () => `<div class="pin-home">${icon('home', 16)}</div>`;

function leafletMap(el, o) {
  const L = window.L;
  const map = L.map(el, { zoomControl: false });
  // Fonds de carte OpenStreetMap (gratuits, sans clé)
  const tiles = L.tileLayer(OSM_TILES, {
    maxZoom: 19, attribution: OSM_ATTR,
  }).addTo(map);
  let errors = 0, swapped = false;
  tiles.on('tileerror', () => {
    if (++errors > 6 && !swapped) {
      swapped = true;
      try { map.remove(); } catch {}
      el.innerHTML = '';
      current = svgMap(el, { ...o, artisan: last });
    }
  });
  let last = o.artisan;
  L.marker(o.home, { icon: L.divIcon({ html: homeIcon(), iconSize: [34, 34], iconAnchor: [17, 17], className: '' }) }).addTo(map);
  let line = null, art = null;
  if (o.artisan) {
    line = L.polyline([o.artisan, o.home], { color: '#0E5A4A', weight: 4, opacity: .85, dashArray: '8 8' }).addTo(map);
    art = L.marker(o.artisan, { icon: L.divIcon({ html: artIcon(o.label || 'M'), iconSize: [40, 40], iconAnchor: [20, 20], className: '' }), zIndexOffset: 500 }).addTo(map);
    art.bindTooltip(`<span class="eta">${o.eta || ''}</span>`, { permanent: true, direction: 'top', offset: [0, -22], className: 'eta-tip' });
    if (!o.eta) art.closeTooltip();
  }
  const fit = () => {
    if (last) map.fitBounds(L.latLngBounds([last, o.home]), { padding: [60, 60], maxZoom: 16 });
    else map.setView(o.home, 15);
  };
  fit();
  setTimeout(() => { map.invalidateSize(); fit(); }, 80);
  return {
    update(p, eta) {
      if (p && art) { last = p; art.setLatLng(p); line.setLatLngs([p, o.home]); if (!map.getBounds().pad(-0.1).contains(p)) fit(); }
      if (art && eta !== undefined) { if (eta) { art.setTooltipContent(`<span class="eta">${eta}</span>`); art.openTooltip(); } else art.closeTooltip(); }
    },
    recenter: fit,
    destroy() { try { map.remove(); } catch {} },
  };
}

function svgMap(el, o) {
  const W = 400, H = 320;
  let box, last = o.artisan, etaText = o.eta || '';
  const frame = () => {
    const all = [o.home, ...(last ? [last] : [])];
    let minLat = Math.min(...all.map(p => p[0])), maxLat = Math.max(...all.map(p => p[0]));
    let minLng = Math.min(...all.map(p => p[1])), maxLng = Math.max(...all.map(p => p[1]));
    const pLat = Math.max((maxLat - minLat) * 0.4, 0.003), pLng = Math.max((maxLng - minLng) * 0.4, 0.003);
    box = { minLat: minLat - pLat, maxLat: maxLat + pLat * 1.6, minLng: minLng - pLng, maxLng: maxLng + pLng };
  };
  const xy = p => [((p[1] - box.minLng) / (box.maxLng - box.minLng)) * W, H - ((p[0] - box.minLat) / (box.maxLat - box.minLat)) * H];
  const inside = p => p[0] > box.minLat && p[0] < box.maxLat && p[1] > box.minLng && p[1] < box.maxLng;
  const roads = [];
  for (let i = 0; i < 7; i++) roads.push(`<path d="M${-20 + i * 70} -10 L${30 + i * 62} ${H + 10}" stroke="#fff" stroke-width="${i % 3 ? 9 : 14}"/>`);
  for (let i = 0; i < 6; i++) roads.push(`<path d="M-10 ${20 + i * 60} L${W + 10} ${i * 55 + 40}" stroke="#fff" stroke-width="${i % 2 ? 8 : 12}"/>`);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" style="position:absolute;inset:0;width:100%;height:100%">
    <rect width="${W}" height="${H}" fill="#ECEAE2"/>
    <path d="M${W - 90} -10 Q${W - 40} ${H / 2} ${W - 70} ${H + 10} L${W + 10} ${H + 10} L${W + 10} -10Z" fill="#CFE0E8"/>
    <rect x="40" y="${H - 110}" width="90" height="60" rx="10" fill="#D7E6D2"/>
    <g>${roads.join('')}</g>
    <line data-line stroke="#0E5A4A" stroke-width="5" stroke-dasharray="10 9" stroke-linecap="round" opacity=".85"/>
  </svg>`;
  const svg = el.querySelector('svg'), lineEl = el.querySelector('[data-line]');
  const home = document.createElement('div');
  home.style.cssText = 'position:absolute;left:0;top:0';
  home.innerHTML = homeIcon();
  el.appendChild(home);
  let art = null, etaEl = null;
  if (last) {
    art = document.createElement('div');
    art.style.cssText = 'position:absolute;left:0;top:0;z-index:2;display:flex;flex-direction:column;align-items:center';
    art.innerHTML = `<span class="eta" style="position:absolute;bottom:46px"></span>${artIcon(o.label || 'M')}`;
    etaEl = art.querySelector('.eta');
    el.appendChild(art);
  }
  const place = (node, p, w) => {
    const r = svg.getBoundingClientRect();
    const scale = Math.max(r.width / W, r.height / H);
    const ox = (r.width - W * scale) / 2, oy = (r.height - H * scale) / 2;
    const [x, y] = xy(p);
    node.style.transform = `translate(${ox + x * scale - w / 2}px, ${oy + y * scale - w / 2}px)`;
  };
  const layout = () => {
    place(home, o.home, 34);
    if (art && last) {
      place(art, last, 40);
      const [x1, y1] = xy(last), [x2, y2] = xy(o.home);
      lineEl.setAttribute('x1', x1); lineEl.setAttribute('y1', y1); lineEl.setAttribute('x2', x2); lineEl.setAttribute('y2', y2);
    } else lineEl.style.display = 'none';
    if (etaEl) { etaEl.textContent = etaText; etaEl.style.display = etaText ? '' : 'none'; }
  };
  frame(); layout();
  requestAnimationFrame(() => { layout(); if (art) art.style.transition = 'transform .9s linear'; });
  window.addEventListener('resize', layout);
  return {
    update(p, eta) {
      if (eta !== undefined) etaText = eta || '';
      if (p) { last = p; if (!inside(p)) frame(); }
      layout();
    },
    recenter() { frame(); layout(); },
    destroy() { window.removeEventListener('resize', layout); },
  };
}

// ---------- Carte pour choisir l'adresse (toucher la carte ou glisser l'épingle) ----------
let extra = [];
export function destroyExtraMaps() { extra.forEach(m => { try { m.remove(); } catch {} }); extra = []; }
const tileLayer = L => L.tileLayer(OSM_TILES, { maxZoom: 19, attribution: OSM_ATTR });

export function pickMap(el, pos, onChange) {
  if (!el) return null;
  if (!window.L) { el.innerHTML = staticPin(); return null; }
  const L = window.L;
  const map = L.map(el, { zoomControl: false, attributionControl: true }).setView(pos, 15);
  tileLayer(L).addTo(map);
  const pin = L.marker(pos, { draggable: true, icon: L.divIcon({ html: homeIcon(), iconSize: [34, 34], iconAnchor: [17, 17], className: '' }) }).addTo(map);
  const move = p => { pin.setLatLng(p); onChange?.([p.lat ?? p[0], p.lng ?? p[1]]); };
  pin.on('dragend', () => { const p = pin.getLatLng(); onChange?.([p.lat, p.lng]); });
  map.on('click', e => move(e.latlng));
  setTimeout(() => map.invalidateSize(), 80);
  extra.push(map);
  return { setPos(p) { pin.setLatLng(p); map.setView(p, 16); }, map };
}

// ---------- Carte des maalems autour du client ----------
export function markersMap(el, center, points) {
  if (!el) return null;
  if (!window.L) { el.innerHTML = staticPin(); return null; }
  const L = window.L;
  const map = L.map(el, { zoomControl: false, scrollWheelZoom: false });
  tileLayer(L).addTo(map);
  L.marker(center, { icon: L.divIcon({ html: homeIcon(), iconSize: [34, 34], iconAnchor: [17, 17], className: '' }) }).addTo(map);
  const all = [center];
  for (const p of points) {
    const m = L.marker(p.pos, { icon: L.divIcon({ html: `<div class="pin-art" style="width:36px;height:36px;font-size:12px;${p.photo ? `background:url('${p.photo}') center/cover;color:transparent` : ''}">${p.label}</div>`, iconSize: [36, 36], iconAnchor: [18, 18], className: '' }) }).addTo(map);
    if (p.href) m.on('click', () => { location.hash = p.href; });
    all.push(p.pos);
  }
  if (all.length > 1) map.fitBounds(L.latLngBounds(all), { padding: [40, 40], maxZoom: 15 }); else map.setView(center, 14);
  setTimeout(() => map.invalidateSize(), 80);
  extra.push(map);
  return map;
}
function staticPin() {
  return `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#ECEAE2;color:var(--muted);font-size:13px;text-align:center;padding:16px">${homeIcon()}</div>`;
}
