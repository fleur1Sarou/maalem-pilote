// Fêtes marocaines et dates du calendrier : décor du bandeau d'accueil et animation plein écran.
// Les fêtes religieuses suivent le calendrier hégirien (Umm al-Qura) ; au Maroc, la date
// officielle peut varier d'un jour selon l'observation de la lune.
import { lang } from './i18n.js';

// name / msg : [français, anglais, darija]
export const EVENTS = [
  { id: 'aid_fitr', hijri: [[10, 1], [10, 3]], name: ['Aïd al-Fitr', 'Eid al-Fitr', 'عيد الفطر'], msg: ['Aïd Moubarak ! Recevez votre famille dans une maison impeccable.', 'Eid Mubarak! Welcome your family in a spotless home.', 'عيد مبارك سعيد! استقبل العائلة فدار نقية.'], colors: ['#0E5A4A', '#1F7A5F'], fx: 'star', cat: 'menage' },
  { id: 'aid_adha', hijri: [[12, 7], [12, 12]], name: ['Aïd al-Adha', 'Eid al-Adha', 'العيد الكبير'], msg: ['Aïd Moubarak ! Grand ménage, cuisine et rangement avant et après la fête.', 'Eid Mubarak! Cleaning and cooking help before and after the celebration.', 'عيد مبارك! تنظيف وطياب قبل وبعد العيد.'], colors: ['#6B3E1E', '#A0642E'], fx: 'star', cat: 'menage' },
  { id: 'ramadan', hijri: [[9, 1], [9, 30]], name: ['Ramadan', 'Ramadan', 'رمضان'], msg: ['Ramadan Moubarak ! Réservez votre ftour, chebakia et briouates faits maison.', 'Ramadan Mubarak! Book a homemade ftour, chebakia and briouates.', 'رمضان مبارك! حجز الفطور، الشباكية والبريوات.'], colors: ['#1B2A4A', '#2E4470'], fx: 'lantern', cat: 'cuisine' },
  { id: 'achoura', hijri: [[1, 8], [1, 10]], name: ['Achoura', 'Ashura', 'عاشوراء'], msg: ['Bonne fête d\'Achoura ! Fakia, pâtisseries et repas de fête.', 'Happy Ashura! Treats, pastries and festive meals.', 'عواشر مبروكة! الفاكية، الحلويات والماكلة.'], colors: ['#5B2A6E', '#8A4A9E'], fx: 'confetti', cat: 'cuisine' },
  { id: 'hijri_year', hijri: [[1, 1], [1, 2]], name: ['Nouvel an de l\'Hégire', 'Islamic New Year', 'رأس السنة الهجرية'], msg: ['Bonne année de l\'Hégire à toutes et à tous.', 'Happy Islamic New Year.', 'سنة هجرية سعيدة.'], colors: ['#0E5A4A', '#2D6E5E'], fx: 'moon', cat: null },
  { id: 'mawlid', hijri: [[3, 11], [3, 13]], name: ['Aïd al-Mawlid', 'Mawlid', 'عيد المولد النبوي'], msg: ['Mawlid Moubarak ! Préparez le repas de fête.', 'Mawlid Mubarak! Prepare the festive meal.', 'مولد مبارك! وجّد ماكلة العيد.'], colors: ['#0E5A4A', '#3B7D4F'], fx: 'star', cat: 'cuisine' },
  { id: 'new_year', md: [[12, 31], [1, 2]], name: ['Nouvel an', 'New Year', 'راس العام'], msg: ['Bonne année ! Une maison en ordre pour bien commencer.', 'Happy New Year! A tidy home to start well.', 'عام سعيد! دار مرتبة باش تبدا مزيان.'], colors: ['#1B1F3A', '#3A2E6E'], fx: 'confetti', cat: 'menage' },
  { id: 'manifeste', md: [[1, 11], [1, 11]], name: ['Manifeste de l\'Indépendance', 'Independence Manifesto Day', 'ذكرى تقديم وثيقة الاستقلال'], msg: ['Commémoration du Manifeste de l\'Indépendance.', 'Independence Manifesto Day.', 'ذكرى تقديم وثيقة الاستقلال.'], colors: ['#A3242C', '#C1272D'], fx: 'star', cat: null },
  { id: 'yennayer', md: [[1, 13], [1, 14]], name: ['Yennayer, Nouvel an amazigh', 'Yennayer, Amazigh New Year', 'إيض يناير'], msg: ['Asseggas ameggaz ! Bonne année amazighe.', 'Asseggas ameggaz! Happy Amazigh New Year.', 'أسكاس أماينو أمباركي!'], colors: ['#8A4B12', '#C2711E'], fx: 'leaf', cat: 'cuisine' },
  { id: 'valentine', md: [[2, 14], [2, 14]], name: ['Saint-Valentin', 'Valentine\'s Day', 'عيد الحب'], msg: ['Un dîner fait maison pour la Saint-Valentin ?', 'A homemade dinner for Valentine\'s Day?', 'عشا فالدار لعيد الحب؟'], colors: ['#8E1F3F', '#C23B5E'], fx: 'heart', cat: 'cuisine' },
  { id: 'women', md: [[3, 8], [3, 8]], name: ['Journée de la femme', 'International Women\'s Day', 'اليوم العالمي للمرأة'], msg: ['Bonne journée à toutes les femmes, et aux maâlmates !', 'Happy Women\'s Day to all women, and women maalems!', 'عيد سعيد لكل النساء والمعلمات!'], colors: ['#6E2A6E', '#A0479A'], fx: 'flower', cat: null },
  { id: 'labour', md: [[5, 1], [5, 1]], name: ['Fête du Travail', 'Labour Day', 'عيد الشغل'], msg: ['Merci à tous les maalems qui font tourner nos maisons.', 'Thank you to every maalem who keeps our homes running.', 'شكرا لكل المعلمين لي كيخدمو ديورنا.'], colors: ['#A3242C', '#C1272D'], fx: 'confetti', cat: null },
  { id: 'mothers', rule: 'mothers', name: ['Fête des mères', 'Mother\'s Day', 'عيد الأم'], msg: ['Offrez une journée de repos à votre maman : ménage ou repas à domicile.', 'Give your mum a day off: cleaning or a home-cooked meal.', 'عطي لماماك نهار راحة: تنظيف ولا ماكلة فالدار.'], colors: ['#8E1F5A', '#C2477E'], fx: 'flower', cat: 'menage' },
  { id: 'fathers', rule: 'fathers', name: ['Fête des pères', 'Father\'s Day', 'عيد الأب'], msg: ['Bonne fête aux papas ! Les petites réparations, on s\'en occupe.', 'Happy Father\'s Day! We\'ll handle the small repairs.', 'عيد سعيد للآباء! الإصلاحات الصغيرة علينا.'], colors: ['#1F4E79', '#2E6CA4'], fx: 'star', cat: 'electricite' },
  { id: 'throne', md: [[7, 30], [7, 30]], name: ['Fête du Trône', 'Throne Day', 'عيد العرش'], msg: ['Bonne fête du Trône à tous les Marocains.', 'Happy Throne Day to all Moroccans.', 'عيد العرش مجيد.'], colors: ['#A3242C', '#C1272D'], fx: 'star', cat: null },
  { id: 'oued_eddahab', md: [[8, 14], [8, 14]], name: ['Allégeance de Oued Eddahab', 'Oued Eddahab Day', 'ذكرى استرجاع وادي الذهب'], msg: ['Commémoration de la récupération de Oued Eddahab.', 'Oued Eddahab Day.', 'ذكرى استرجاع وادي الذهب.'], colors: ['#A3242C', '#C1272D'], fx: 'star', cat: null },
  { id: 'revolution', md: [[8, 20], [8, 20]], name: ['Révolution du Roi et du Peuple', 'Revolution of the King and the People', 'ثورة الملك والشعب'], msg: ['Commémoration de la Révolution du Roi et du Peuple.', 'Revolution of the King and the People Day.', 'ذكرى ثورة الملك والشعب.'], colors: ['#A3242C', '#C1272D'], fx: 'star', cat: null },
  { id: 'youth', md: [[8, 21], [8, 21]], name: ['Fête de la Jeunesse', 'Youth Day', 'عيد الشباب'], msg: ['Bonne fête de la Jeunesse !', 'Happy Youth Day!', 'عيد الشباب سعيد!'], colors: ['#A3242C', '#C1272D'], fx: 'confetti', cat: null },
  { id: 'green_march', md: [[11, 6], [11, 6]], name: ['Marche verte', 'Green March', 'المسيرة الخضراء'], msg: ['Commémoration de la Marche verte.', 'Green March Day.', 'ذكرى المسيرة الخضراء.'], colors: ['#0E6B3A', '#1E8A4F'], fx: 'star', cat: null },
  { id: 'independence', md: [[11, 18], [11, 18]], name: ['Fête de l\'Indépendance', 'Independence Day', 'عيد الاستقلال'], msg: ['Bonne fête de l\'Indépendance !', 'Happy Independence Day!', 'عيد الاستقلال مجيد!'], colors: ['#A3242C', '#C1272D'], fx: 'star', cat: null },
  { id: 'back_to_school', md: [[9, 1], [9, 12]], name: ['Rentrée', 'Back to school', 'الدخول المدرسي'], msg: ['C\'est la rentrée : bureau, étagères, peinture de la chambre…', 'Back to school: desks, shelves, painting the bedroom…', 'الدخول المدرسي: مكتب، رفوف، صباغة البيت…'], colors: ['#1F4E79', '#2E6CA4'], fx: 'leaf', cat: 'menuiserie' },
  { id: 'year_end', md: [[12, 20], [12, 30]], name: ['Fin d\'année', 'End of year', 'آخر العام'], msg: ['Fin d\'année : grand ménage et petites réparations avant les fêtes.', 'End of year: deep clean and small repairs before the holidays.', 'آخر العام: تنظيف كبير وإصلاحات قبل العطلة.'], colors: ['#1B2A4A', '#2E4470'], fx: 'snow', cat: 'menage' },
  { id: 'summer', md: [[7, 1], [8, 31]], name: ['Été', 'Summer', 'الصيف'], msg: ['Il fait chaud : entretien et recharge de la clim.', 'It\'s hot: air-con servicing and refill.', 'السخونية: صيانة وشارج الكليما.'], colors: ['#B8621B', '#E08A2E'], fx: 'sun', cat: 'clim' },
];

function hijri(d) {
  for (const cal of ['islamic-umalqura', 'islamic']) {
    try {
      const parts = new Intl.DateTimeFormat('en-u-ca-' + cal + '-nu-latn', { day: 'numeric', month: 'numeric' }).formatToParts(d);
      const m = +parts.find(p => p.type === 'month').value, day = +parts.find(p => p.type === 'day').value;
      if (m && day) return [m, day];
    } catch {}
  }
  return null;
}
const nthSunday = (y, m, n) => { const d = new Date(y, m - 1, 1); const first = (7 - d.getDay()) % 7 + 1; return first + (n - 1) * 7; };
const lastSunday = (y, m) => { const d = new Date(y, m, 0); return d.getDate() - d.getDay(); };
const inMd = (d, [[m1, d1], [m2, d2]]) => {
  const v = (d.getMonth() + 1) * 100 + d.getDate(), a = m1 * 100 + d1, b = m2 * 100 + d2;
  return a <= b ? v >= a && v <= b : v >= a || v <= b;
};

export function eventOn(date = new Date()) {
  const forced = previewId();
  if (forced) return EVENTS.find(e => e.id === forced) || null;
  const h = hijri(date);
  for (const e of EVENTS) {
    if (e.hijri && h && (h[0] === e.hijri[0][0]) && h[1] >= e.hijri[0][1] && h[1] <= e.hijri[1][1]) return e;
    if (e.md && inMd(date, e.md)) return e;
    if (e.rule === 'mothers' && date.getMonth() === 4 && Math.abs(date.getDate() - lastSunday(date.getFullYear(), 5)) <= 1) return e;
    if (e.rule === 'fathers' && date.getMonth() === 5 && Math.abs(date.getDate() - nthSunday(date.getFullYear(), 6, 3)) <= 1) return e;
  }
  return null;
}
const IDX = { fr: 0, en: 1, ar: 2 };
export const evName = e => e.name[IDX[lang()] ?? 0];
export const evMsg = e => e.msg[IDX[lang()] ?? 0];

// Aperçu d'une fête depuis l'administration (pour vérifier le rendu)
export function previewId() { try { return sessionStorage.getItem('maalem-event-preview'); } catch { return null; } }
export function setPreview(id) { try { id ? sessionStorage.setItem('maalem-event-preview', id) : sessionStorage.removeItem('maalem-event-preview'); } catch {} }

// Motif décoratif du bandeau
export function bannerArt(e) {
  const c = 'rgba(255,255,255,.16)';
  const shapes = {
    lantern: `<g fill="none" stroke="${c}" stroke-width="2"><path d="M40 8v8M30 16h20l4 10-4 26H30l-4-26z"/><path d="M34 52l-2 8h16l-2-8"/><path d="M110 0v18M102 18h16l3 8-3 20h-16l-3-20z"/></g><circle cx="150" cy="24" r="10" fill="${c}"/><circle cx="155" cy="20" r="9" fill="${e.colors[0]}"/>`,
    star: `<g fill="${c}"><path d="M40 10l5 12 13 1-10 8 3 13-11-7-11 7 3-13-10-8 13-1z"/><path d="M120 30l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z"/><path d="M160 8l2 5 5 .5-4 3 1 5-4-3-4 3 1-5-4-3 5-.5z"/></g>`,
    confetti: `<g fill="${c}"><rect x="20" y="10" width="8" height="4" transform="rotate(20 24 12)"/><rect x="60" y="30" width="8" height="4" transform="rotate(-30 64 32)"/><circle cx="100" cy="14" r="3"/><rect x="130" y="40" width="8" height="4" transform="rotate(45 134 42)"/><circle cx="160" cy="26" r="3"/></g>`,
    heart: `<g fill="${c}"><path d="M40 24c-6-8-18-2-12 8l12 10 12-10c6-10-6-16-12-8z"/><path d="M130 14c-4-5-12-1-8 5l8 7 8-7c4-6-4-10-8-5z"/></g>`,
    moon: `<circle cx="140" cy="28" r="16" fill="${c}"/><circle cx="147" cy="22" r="14" fill="${e.colors[0]}"/><g fill="${c}"><circle cx="40" cy="16" r="2"/><circle cx="80" cy="34" r="2"/></g>`,
    flower: `<g fill="${c}">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="40" cy="18" rx="5" ry="10" transform="rotate(${a} 40 28)"/>`).join('')}${[0, 72, 144, 216, 288].map(a => `<ellipse cx="140" cy="14" rx="4" ry="8" transform="rotate(${a} 140 22)"/>`).join('')}</g>`,
    leaf: `<g fill="${c}"><path d="M30 40c0-20 20-30 34-30-2 16-14 30-34 30z"/><path d="M120 34c0-14 14-22 24-22-2 12-10 22-24 22z"/></g>`,
    snow: `<g stroke="${c}" stroke-width="2">${[[40, 20], [120, 34], [160, 12]].map(([x, y]) => `<path d="M${x - 8} ${y}h16M${x} ${y - 8}v16M${x - 6} ${y - 6}l12 12M${x + 6} ${y - 6}l-12 12"/>`).join('')}</g>`,
    sun: `<circle cx="140" cy="26" r="12" fill="${c}"/><g stroke="${c}" stroke-width="2">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M140 6v-4" transform="rotate(${a} 140 26)"/>`).join('')}</g>`,
  };
  return `<svg viewBox="0 0 180 60" preserveAspectRatio="xMaxYMid meet" aria-hidden="true" style="position:absolute;inset-inline-end:0;top:0;height:100%;width:60%;pointer-events:none">${shapes[e.fx] || shapes.star}</svg>`;
}

// Animation plein écran (une fois par jour et par fête)
export function playEffect(e, force = false) {
  if (!e) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const key = 'maalem-fx-' + e.id + '-' + new Date().toDateString();
  try { if (!force && localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch {}
  const cv = document.createElement('canvas');
  cv.className = 'fx-canvas';
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = cv.width = innerWidth * dpr, H = cv.height = innerHeight * dpr;
  cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
  const palette = { lantern: ['#E9A23B', '#F6D27A', '#C1272D'], star: ['#E9A23B', '#FFFFFF', '#F6D27A'], confetti: ['#E9A23B', '#0E5A4A', '#C1272D', '#2E6CA4', '#FFFFFF'], heart: ['#C23B5E', '#E9A23B', '#FFFFFF'], moon: ['#F6D27A', '#FFFFFF'], flower: ['#C2477E', '#E9A23B', '#FFFFFF'], leaf: ['#C2711E', '#E9A23B', '#6B8E23'], snow: ['#FFFFFF', '#DDE8F5'], sun: ['#E9A23B', '#F6D27A'] }[e.fx] || ['#E9A23B', '#FFFFFF'];
  const N = e.fx === 'lantern' ? 18 : 70;
  const P = Array.from({ length: N }, () => ({
    x: Math.random() * W, y: -Math.random() * H * 0.8, s: (e.fx === 'lantern' ? 14 + Math.random() * 10 : 5 + Math.random() * 7) * dpr,
    vy: (1.2 + Math.random() * 2.2) * dpr, vx: (Math.random() - .5) * 1.2 * dpr, r: Math.random() * 6.28, vr: (Math.random() - .5) * .12,
    c: palette[Math.floor(Math.random() * palette.length)],
  }));
  const shape = (p) => {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.strokeStyle = p.c; const s = p.s;
    switch (e.fx) {
      case 'lantern':
        ctx.rotate(-p.r + Math.sin(p.r) * .2);
        ctx.fillRect(-s * .08, -s * 1.3, s * .16, s * .4);
        ctx.beginPath(); ctx.moveTo(-s * .5, -s * .9); ctx.lineTo(s * .5, -s * .9); ctx.lineTo(s * .7, -s * .4); ctx.lineTo(s * .5, s * .7); ctx.lineTo(-s * .5, s * .7); ctx.lineTo(-s * .7, -s * .4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,240,200,.85)'; ctx.fillRect(-s * .25, -s * .5, s * .5, s * .9); break;
      case 'heart':
        ctx.beginPath(); ctx.moveTo(0, s * .4); ctx.bezierCurveTo(-s, -s * .2, -s * .4, -s, 0, -s * .4); ctx.bezierCurveTo(s * .4, -s, s, -s * .2, 0, s * .4); ctx.fill(); break;
      case 'confetti':
        ctx.fillRect(-s * .6, -s * .25, s * 1.2, s * .5); break;
      case 'flower':
        for (let i = 0; i < 5; i++) { ctx.rotate(1.2566); ctx.beginPath(); ctx.ellipse(0, -s * .5, s * .28, s * .5, 0, 0, 6.28); ctx.fill(); } break;
      case 'leaf':
        ctx.beginPath(); ctx.ellipse(0, 0, s * .35, s * .8, 0, 0, 6.28); ctx.fill(); break;
      case 'snow':
        ctx.lineWidth = Math.max(1, s * .12); for (let i = 0; i < 3; i++) { ctx.rotate(1.047); ctx.beginPath(); ctx.moveTo(-s * .7, 0); ctx.lineTo(s * .7, 0); ctx.stroke(); } break;
      case 'moon':
      case 'sun':
        ctx.beginPath(); ctx.arc(0, 0, s * .4, 0, 6.28); ctx.fill(); break;
      default: // étoile à huit branches (khatam)
        ctx.fillRect(-s * .45, -s * .45, s * .9, s * .9); ctx.rotate(.785); ctx.fillRect(-s * .45, -s * .45, s * .9, s * .9);
    }
    ctx.restore();
  };
  const t0 = performance.now(), DUR = 4200;
  const frame = (now) => {
    const el = now - t0;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = el > DUR - 800 ? Math.max(0, (DUR - el) / 800) : 1;
    for (const p of P) { p.y += p.vy; p.x += p.vx + Math.sin((el / 600) + p.r) * .4 * dpr; p.r += p.vr; shape(p); }
    if (el < DUR) requestAnimationFrame(frame); else cv.remove();
  };
  requestAnimationFrame(frame);
  cv.addEventListener('click', () => cv.remove());
}
