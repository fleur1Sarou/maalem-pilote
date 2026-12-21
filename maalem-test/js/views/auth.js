// Accueil, connexion (code par e-mail ou mot de passe) et inscriptions (client et artisan)
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { esc, toast, readImage, uid, now } from '../util.js';
import { db, save, user, artisan, me, CATEGORIES, ZONES, HOME, zonePos, sendEmailCode, verifyEmailCode, authEmail, sessionFromProfile, signInPassword, setPassword, callFunction, KYC_ENABLED, notifyEvent } from '../store.js';
import { brand, langBtn, topbar, steps, catName, catIcon, logo } from '../ui.js';
import { go, rerender } from '../router.js';

// Données de l'inscription en cours (gardées le temps de la session du navigateur)
const F = JSON.parse(sessionStorage.getItem('maalem-flow') || '{}');
const keep = () => sessionStorage.setItem('maalem-flow', JSON.stringify(F));
let PW = ''; // mot de passe choisi à l'inscription : jamais enregistré dans le navigateur
const days = () => [t('d_mon'), t('d_tue'), t('d_wed'), t('d_thu'), t('d_fri'), t('d_sat'), t('d_sun')];

export function welcome() {
  return { html: `<div class="splash">
    <div class="pattern"></div>
    <div class="row between">${brand('#fff', 44)}${langBtn()}</div>
    <div style="flex:1"></div>
    <div class="col gap16">
      <h1 style="font-size:36px;line-height:1.08;font-weight:800">${t('welcome_title')}</h1>
      <p style="opacity:.85;font-size:16px">${t('welcome_sub')}</p>
      <div class="col gap8" style="margin-top:6px">
        ${[['shield', 'welcome_p1'], ['file', 'welcome_p2'], ['pin', 'welcome_p3']].map(([ic, k]) => `<div class="row" style="gap:10px">${icon(ic, 20)}<span>${t(k)}</span></div>`).join('')}
      </div>
    </div>
    <div class="col gap8">
      <button class="btn amber block" data-act="start" data-role="client">${t('i_need_artisan')}</button>
      <button class="btn block" style="background:rgba(255,255,255,.12)" data-act="start" data-role="artisan">${t('i_am_artisan')}</button>
    </div>
  </div>` };
}

export function login() {
  const role = F.role || 'client';
  return { html: `<div class="screen">
    <div class="hero round" style="padding-top:22px">
      <div class="row between">${brand('#fff', 36)}${langBtn()}</div>
      <h2 style="margin-top:12px">${t('login_title')}</h2>
      <p>${t('login_sub')}</p>
    </div>
    <form class="scroll" data-form="login" novalidate>
      <div class="field"><span>${t('i_am')}</span>
        <div class="seg"><button type="button" class="${role === 'client' ? 'on' : ''}" data-act="role" data-role="client">${t('role_client')}</button><button type="button" class="${role === 'artisan' ? 'on' : ''}" data-act="role" data-role="artisan">${t('role_artisan')}</button></div>
      </div>
      <label class="field"><span>${t('email')}</span>
        <input class="input" name="email" type="email" inputmode="email" autocomplete="username email" placeholder="nom@exemple.com" value="${esc(F.email || '')}" required dir="ltr">
        ${F.mode === 'password' ? '' : `<small>${t('email_help')}</small>`}
      </label>
      ${F.mode === 'password' ? `<label class="field"><span>${t('password')}</span><input class="input" name="password" type="password" autocomplete="current-password" required dir="ltr"></label>
      <button class="btn block" type="submit">${t('sign_in')}</button>
      <button type="button" class="link small" data-act="login-mode" data-v="code" style="align-self:center">${t('use_code_instead')}</button>`
      : `<button class="btn block" type="submit">${t('get_code')}</button>
      <button type="button" class="link small" data-act="login-mode" data-v="password" style="align-self:center">${t('have_password')}</button>`}
      <p class="xs muted" style="text-align:center">${t('terms')} <a href="#/terms" class="link">${t('read_terms')}</a></p>
    </form>
  </div>` };
}

export function otp() {
  if (!F.email) return go('login');
  return { html: `<div class="screen">${topbar('', '', 'login')}
    <form class="scroll" data-form="otp">
      <div class="av" style="width:56px;height:56px;border-radius:16px">${icon('send', 26)}</div>
      <h2 style="font-size:28px">${t('otp_title')}</h2>
      <p class="muted">${t('otp_sent_email', { email: `<b dir="ltr">${esc(F.email)}</b>` })} <a href="#/login" class="link">${t('edit')}</a></p>
      <input class="input otp-one" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="••••••" aria-label="${t('otp_title')}" dir="ltr">
      <div class="card soft small row top">${icon('bell', 18)} <span>${t('otp_spam')}</span></div>
      <button type="button" class="link" data-act="resend" style="align-self:flex-start">${t('resend')}</button>
      <div style="flex:1"></div>
      <button class="btn block" type="submit">${t('verify')}</button>
    </form></div>`,
  after(root) {
    const inp = root.querySelector('input[name="code"]');
    const form = root.querySelector('form');
    inp?.focus();
    inp?.addEventListener('input', () => {
      inp.value = inp.value.replace(/\D/g, '').slice(0, 8);
      if (inp.value.length === 8) form.requestSubmit();
    });
    inp?.addEventListener('paste', e => {
      const v = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 8);
      if (v.length >= 6) { e.preventDefault(); inp.value = v; form.requestSubmit(); }
    });
  } };
}

export function signupClient() {
  if (!db.uid) return go('login');
  const p = F.profile || {};
  return { html: `<div class="screen">${topbar(t('create_account'), t('create_account_sub'), 'login')}
    <form class="scroll" data-form="signup-client">
      <div class="label">${t('contact')}</div>
      <div class="grid2">
        <label class="field"><span>${t('first_name')}</span><input class="input" name="firstName" required value="${esc(p.firstName || '')}" autocomplete="given-name"></label>
        <label class="field"><span>${t('last_name')}</span><input class="input" name="lastName" required value="${esc(p.lastName || '')}" autocomplete="family-name"></label>
      </div>
      <div class="card soft row" style="padding:12px 14px"><span class="grow" dir="ltr" style="text-align:start">${esc(authEmail())}</span><span class="badge">${icon('check', 14)} ${t('verified')}</span></div>
      <label class="field"><span>${t('phone')}</span><div class="phone"><b>+212</b><input name="phone" inputmode="tel" autocomplete="tel" placeholder="6 12 34 56 78" value="${esc(p.phone || '')}" required></div><small>${t('phone_contact_help')}</small></label>
      <div class="label">${t('location')}</div>
      <button type="button" class="btn ghost block" data-act="geo">${icon('locate', 18)} ${t('use_my_position')}</button>
      <div class="grid2">
        <label class="field"><span>${t('city')}</span><select class="input" name="city">${['Casablanca', 'Rabat', 'Marrakech', 'Tanger', 'Fès', 'Agadir', 'Meknès', 'Oujda'].map(c => `<option ${p.city === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label class="field"><span>${t('quarter')}</span><input class="input" name="quarter" required value="${esc(p.quarter || '')}" list="zones"><datalist id="zones">${ZONES.map(z => `<option value="${z}">`).join('')}</datalist></label>
      </div>
      <label class="field"><span>${t('address')}</span><input class="input" name="address" required value="${esc(p.address || '')}" placeholder="${t('address_ph')}"></label>
      <label class="field"><span>${t('hint')}</span><input class="input" name="hint" value="${esc(p.hint || '')}" placeholder="${t('hint_ph')}"></label>
      <label class="field"><span>${t('password')} <span class="muted small">${t('optional')}</span></span><input class="input" name="password" type="password" minlength="8" autocomplete="new-password" dir="ltr"><small>${t('password_help')}</small></label>
      <label class="row top small" style="gap:10px"><input type="checkbox" name="consent" style="width:20px;height:20px;margin-top:2px;flex:none;accent-color:var(--g)"><span>${t('terms_client')} <a href="#/terms" class="link" target="_blank">${t('read_terms')}</a></span></label>
      <button class="btn block" type="submit">${t('create_account')}</button>
    </form></div>` };
}

// Inscription artisan : 1 identité, 2 métier, 3 disponibilités
export function signupPro(step) {
  if (!db.uid) return go('login');
  const s = Number(step) || 1;
  const p = F.pro || (F.pro = { trades: [], zones: [], avail: [[1, 1, 0], [1, 1, 0], [1, 1, 0], [1, 1, 0], [1, 1, 0], [1, 1, 0], [0, 0, 0]], urgent: true, works: [] });
  const titles = [t('pro_s1'), t('pro_s2'), t('pro_s3')];
  let body = '';
  if (s === 1) {
    const up = (k, label, ic) => `<label class="upload ${p[k] ? 'done img' : ''}" style="${p[k] ? `background-image:linear-gradient(rgba(0,0,0,.25),rgba(0,0,0,.25)),url('${p[k]}')` : ''}">
      ${p[k] ? icon('check', 22) : icon(ic, 24)}<span>${p[k] ? t('added') : label}</span>
      <input type="file" accept="image/*" capture="environment" data-up="${k}"></label>`;
    body = `<div class="card soft row top small">${icon('shield', 20)}<span>${t('cni_why')}</span></div>
      <div class="field"><span>${t('profile_photo')} <span class="badge amber">${t('required')}</span></span>
        <label class="row photo-pick-big" style="gap:14px;cursor:pointer"><span class="av lg" style="${p.photo ? `background-image:url('${p.photo}')` : ''}">${p.photo ? '' : icon('camera', 26)}</span><span class="small grow">${p.photo ? t('change_photo') : t('profile_photo_help')}</span><input type="file" accept="image/*" capture="user" data-up="photo" hidden></label></div>
      <div class="grid2">
        <label class="field"><span>${t('first_name')}</span><input class="input" name="firstName" required value="${esc(p.firstName || '')}"></label>
        <label class="field"><span>${t('last_name')}</span><input class="input" name="lastName" required value="${esc(p.lastName || '')}"></label>
        <label class="field" style="grid-column:1/-1"><span>${t('phone')}</span><div class="phone"><b>+212</b><input name="phone" inputmode="tel" autocomplete="tel" placeholder="6 12 34 56 78" value="${esc(p.phone || '')}" required></div><small>${t('phone_contact_help')}</small></label>
        <label class="field"><span>${t('cni_number')}</span><input class="input" name="cni" required placeholder="BE123456" value="${esc(p.cni || '')}" style="text-transform:uppercase"></label>
        <label class="field"><span>${t('cni_expiry')}</span><input class="input" name="expiry" type="date" required value="${esc(p.expiry || '')}"></label>
      </div>
      <div class="field"><span>${t('cni_photos')}</span><div class="grid2">${up('recto', t('cni_front'), 'camera')}${up('verso', t('cni_back'), 'camera')}</div></div>
      ${up('selfie', t('selfie'), 'user')}
      <p class="xs muted">${t('cni_ai')}</p>
      <label class="field"><span>${t('password')} <span class="muted small">${t('optional')}</span></span><input class="input" name="password" type="password" minlength="8" autocomplete="new-password" value="" dir="ltr"><small>${t('password_help')}</small></label>`;
  } else if (s === 2) {
    body = `<div class="field"><span>${t('trades')} <span class="muted small">${t('several')}</span></span>
        <div class="chips">${CATEGORIES.map(c => `<button type="button" class="chip ${p.trades.includes(c.id) ? 'on' : ''}" data-act="toggle-pro" data-k="trades" data-v="${c.id}">${catIcon(c.id, 16)} ${catName(c.id)}</button>`).join('')}</div></div>
      <label class="field"><span>${t('experience')}</span><select class="input" name="experience">${['lt2', '2_5', '5_10', 'gt10'].map(x => `<option value="${x}" ${p.experience === x ? 'selected' : ''}>${t('exp_' + x)}</option>`).join('')}</select></label>
      <div class="field"><span>${t('zones')}</span>
        <div class="chips">${ZONES.map(z => `<button type="button" class="chip ${p.zones.includes(z) ? 'on' : ''}" data-act="toggle-pro" data-k="zones" data-v="${esc(z)}">${esc(z)}</button>`).join('')}</div></div>
      <label class="field"><span>${t('bio')}</span><textarea class="input" name="bio" placeholder="${t('bio_ph')}">${esc(p.bio || '')}</textarea></label>
      <div class="field"><span>${t('work_photos')} <span class="muted small">${t('optional')}</span></span>
        <div class="photo-row">${p.works.map((w, i) => `<div class="photo has" style="background-image:url('${w}')" data-act="rm-work" data-i="${i}" title="${t('remove')}"></div>`).join('')}
        ${p.works.length < 6 ? `<label class="photo">${icon('plus', 24)}<input type="file" accept="image/*" data-up="work"></label>` : ''}</div></div>`;
  } else {
    body = `<p class="muted">${t('avail_help')}</p>
      <div class="card"><div class="avail">
        <span></span><span class="h">${t('morning')}<br>8h–12h</span><span class="h">${t('afternoon')}<br>14h–18h</span><span class="h">${t('evening')}<br>18h–21h</span>
        ${days().map((d, i) => `<span class="d">${d}</span>${[0, 1, 2].map(j => `<button type="button" class="${p.avail[i][j] ? 'on' : ''}" data-act="avail" data-i="${i}" data-j="${j}">${p.avail[i][j] ? t('available') : '—'}</button>`).join('')}`).join('')}
      </div></div>
      <div class="card row"><div class="grow"><b>${t('accept_urgent')}</b><p class="small muted">${t('accept_urgent_help')}</p></div><button type="button" class="switch ${p.urgent ? 'on' : ''}" data-act="urgent" role="switch" aria-checked="${p.urgent}" aria-label="${t('accept_urgent')}"></button></div>
      <label class="row top small" style="gap:10px"><input type="checkbox" name="consent" ${p.consent ? 'checked' : ''} style="width:20px;height:20px;margin-top:2px;flex:none;accent-color:var(--g)"><span>${t('terms_pro')} <a href="#/terms" class="link" target="_blank">${t('read_terms')}</a></span></label>`;
  }
  return { html: `<div class="screen">${topbar(titles[s - 1], t('pro_step', { n: s }), s === 1 ? 'login' : 'signup/pro/' + (s - 1))}${steps(s, 3)}
    <form class="scroll" data-form="signup-pro" data-step="${s}">${body}</form>
    <div class="footer-cta"><button class="btn" data-act="submit-pro">${s === 3 ? t('send_file') : t('continue')}</button></div></div>`,
  after(root) {
    root.querySelectorAll('[data-up]').forEach(inp => inp.addEventListener('change', async () => {
      const f = inp.files?.[0]; if (!f) return;
      captureFields(root);
      try {
        const img = await readImage(f, inp.dataset.up === 'work' ? 700 : inp.dataset.up === 'photo' ? 400 : 1000);
        if (inp.dataset.up === 'work') p.works.push(img); else p[inp.dataset.up] = img;
        keep(); rerender();
      } catch { toast(t('photo_error')); }
    }));
  } };
}

function captureFields(root) {
  const form = root.querySelector('form[data-form="signup-pro"]');
  if (!form) return;
  new FormData(form).forEach((v, k) => { if (k === 'password') PW = String(v); else F.pro[k] = typeof v === 'string' ? v.trim() : v; });
  keep();
}

export function proPending() {
  const u = me();
  const a = artisan(u?.id);
  if (!a) return go('');
  if (a.status === 'approved') return go('pro');
  const refused = a.status === 'rejected';
  const kyc = a.cni?.kycStatus || null;
  const kycDone = kyc === 'Approved';
  const kycLabel = kyc ? t('kycs_' + kyc.toLowerCase().replace(/\s+/g, '_')) : '';
  const items = [['phone_verified', true], ['cni_sent', true], ['trade_set', true],
    KYC_ENABLED ? ['kyc_step', kycDone] : ['team_check', false], ['account_active', a.status === 'approved']];
  const canRetry = refused && kyc === 'Declined';
  const kycBlock = KYC_ENABLED && (!refused || canRetry) && !kycDone ? `<div class="card amber" style="gap:10px">
      <b>${icon('shield', 18)} ${t('kyc_title')}</b><p class="small">${t('kyc_text')}</p>
      ${kyc && kyc !== 'Not Started' ? `<span class="badge">${esc(kycLabel || kyc)}</span>` : ''}
      <button class="btn" data-act="kyc-start">${kyc && kyc !== 'Not Started' ? t('kyc_restart') : t('kyc_start')}</button>
      ${kyc ? `<button class="link small" data-act="kyc-check" style="align-self:flex-start">${t('kyc_refresh')}</button>` : ''}
      <p class="xs muted">${t('kyc_privacy')}</p></div>` : '';
  return { html: `<div class="screen"><div class="scroll">
    <div class="av amber" style="width:64px;height:64px;border-radius:18px;margin-top:20px">${icon(refused ? 'alert' : 'clock', 30)}</div>
    <h2 style="font-size:28px">${refused ? t('pending_refused') : t('pending_title', { name: esc(u.firstName) })}</h2>
    <p class="muted">${refused ? esc(a.rejectReason || t('pending_refused_help')) : KYC_ENABLED ? t('pending_sub_kyc') : t('pending_sub')}</p>
    ${kycBlock}
    <div class="card">${items.map(([k, ok], i) => `<div class="row" style="gap:10px"><span class="av" style="width:26px;height:26px;${ok ? 'background:var(--g);color:#fff' : i === 3 ? 'background:var(--a);color:#fff' : 'background:#fff;border:2px solid #C8CCC6'}">${ok ? icon('check', 14) : ''}</span><span class="${ok || i === 3 ? 'b' : 'muted'}">${t(k)}</span></div>`).join('')}</div>
    <div class="card soft small row top">${icon('bell', 18)} <span>${t('pending_live')}</span></div>
    <div style="flex:1"></div>
    <button class="btn ghost block" data-act="logout">${icon('logout', 18)} ${t('logout')}</button>
  </div></div>` };
}

export const actions = {
  start(el) { F.role = el.dataset.role; keep(); go('login'); },
  role(el) { F.role = el.dataset.role; keep(); rerender(); },
  'login-mode'(el, e, root) { const em = root.querySelector('input[name="email"]')?.value; if (em) F.email = em.trim().toLowerCase(); F.mode = el.dataset.v; keep(); rerender(); },
  async 'kyc-start'(el) {
    el.disabled = true; el.textContent = t('kyc_opening');
    const r = await callFunction('kyc-start');
    el.disabled = false; el.textContent = t('kyc_start');
    if (r.url) { location.href = r.url; return; }
    if (r.status === 'Approved') { await kycCheck(); return; }
    toast(r.error === 'not_configured' || r.error === 'site_url_missing' ? t('kyc_not_ready') : t('kyc_error'), 6000);
  },
  async 'kyc-check'() { await kycCheck(true); },
  async resend() { const e = await sendEmailCode(F.email); toast(e ? emailError(e) : t('code_resent'), 5000); },
  geo(el) {
    const form = el.closest('form');
    if (!navigator.geolocation) return toast(t('geo_unavailable'));
    toast(t('geo_searching'));
    navigator.geolocation.getCurrentPosition(p => {
      F.profile = { ...(F.profile || {}), pos: [p.coords.latitude, p.coords.longitude] }; keep();
      toast(t('geo_ok'));
      if (form && !form.address.value) form.address.value = t('geo_address');
    }, () => toast(t('geo_denied')), { timeout: 8000 });
  },
  'toggle-pro'(el, e, root) {
    captureFields(root);
    const arr = F.pro[el.dataset.k]; const v = el.dataset.v;
    const i = arr.indexOf(v); i < 0 ? arr.push(v) : arr.splice(i, 1);
    keep(); rerender();
  },
  'rm-work'(el, e, root) { captureFields(root); F.pro.works.splice(Number(el.dataset.i), 1); keep(); rerender(); },
  avail(el, e, root) { captureFields(root); const a = F.pro.avail[el.dataset.i]; a[el.dataset.j] = a[el.dataset.j] ? 0 : 1; keep(); rerender(); },
  urgent(el, e, root) { captureFields(root); F.pro.urgent = !F.pro.urgent; keep(); rerender(); },
  'submit-pro'(el, e, root) { root.querySelector('form[data-form="signup-pro"]').requestSubmit(); },
};

export const forms = {
  async login(fd, form) {
    const email = String(fd.get('email') || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast(t('email_invalid'));
    F.email = email; F.role = F.role || 'client'; keep();
    if (F.mode === 'password') {
      const btn = form.querySelector('button[type=submit]'); btn.disabled = true;
      const e = await signInPassword(email, String(fd.get('password') || ''));
      btn.disabled = false;
      if (e) return toast(/invalid/i.test(e.message || '') ? t('password_wrong') : emailError(e), 6000);
      return afterSignIn();
    }
    const btn = form.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = t('sending');
    const e = await sendEmailCode(email);
    btn.disabled = false; btn.textContent = t('get_code');
    if (e) return toast(emailError(e), 7000);
    go('otp');
  },
  async otp(fd, form) {
    const code = String(fd.get('code') || '').replace(/\D/g, '');
    if (code.length < 6) return toast(t('code_short'));
    const btn = form.querySelector('button[type=submit]'); if (btn) btn.disabled = true;
    const e = await verifyEmailCode(F.email, code);
    if (btn) btn.disabled = false;
    if (e) {
      const inp = form.querySelector('input[name="code"]'); inp.value = ''; inp.focus();
      return toast(/expired/i.test(e.message || '') ? t('code_expired') : t('code_wrong'), 5000);
    }
    afterSignIn();
  },
  async 'signup-client'(fd, form) {
    const p = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v).trim()]));
    if (!p.firstName || !p.lastName || !p.quarter || !p.address || !p.phone) return toast(t('fill_required'));
    const phone = cleanPhone(p.phone); if (!phone) return toast(t('phone_invalid'));
    if (!p.consent) return toast(t('consent_needed'));
    if (!db.uid) return go('login');
    if (p.password && p.password.length < 8) return toast(t('password_short'));
    const u = { id: db.uid, role: 'client', phone, firstName: p.firstName, lastName: p.lastName, email: authEmail(), city: p.city, quarter: p.quarter, address: p.address, hint: p.hint, pos: F.profile?.pos || zonePos(p.quarter) };
    db.users.push(u);
    form.querySelector('button[type=submit]').disabled = true;
    const errs = await save(true);
    if (errs.length) { form.querySelector('button[type=submit]').disabled = false; return; }
    if (p.password) { const pe = await setPassword(p.password); toast(pe ? t('password_error') : t('password_saved')); }
    sessionFromProfile();
    sessionStorage.removeItem('maalem-flow'); Object.keys(F).forEach(k => delete F[k]);
    toast(t('welcome_name', { name: u.firstName })); go('home');
  },
  async 'signup-pro'(fd, form) {
    const s = Number(form.dataset.step);
    fd.forEach((v, k) => { if (k === 'password') PW = String(v); else F.pro[k] = String(v).trim(); });
    const p = F.pro;
    if (s === 1) {
      if (!p.photo) return toast(t('profile_photo_missing'));
      if (PW && PW.length < 8) return toast(t('password_short'));
      if (!p.firstName || !p.lastName || !p.cni || !p.expiry || !p.phone) return toast(t('fill_required'));
      if (!cleanPhone(p.phone)) return toast(t('phone_invalid'));
      if (!/^[A-Za-z]{1,2}\d{4,7}$/.test(p.cni)) return toast(t('cni_invalid'));
      if (new Date(p.expiry) < new Date()) return toast(t('cni_expired'));
      if (!p.recto || !p.verso || !p.selfie) return toast(t('cni_photos_missing'));
      keep(); return go('signup/pro/2');
    }
    if (s === 2) {
      if (!p.trades.length) return toast(t('pick_trade'));
      if (!p.zones.length) return toast(t('pick_zone'));
      keep(); return go('signup/pro/3');
    }
    if (!p.avail.some(d => d.some(Boolean))) return toast(t('pick_slot'));
    if (!fd.get('consent')) return toast(t('consent_needed'));
    if (!db.uid) return go('login');
    const u = { id: db.uid, role: 'artisan', phone: cleanPhone(p.phone), email: authEmail(), photo: p.photo, firstName: p.firstName, lastName: p.lastName, city: 'Casablanca', quarter: p.zones[0], pos: F.pro.pos || zonePos(p.zones[0]) };
    db.users.push(u);
    db.artisans.push({
      userId: u.id, status: 'pending', trades: p.trades, zones: p.zones, experience: p.experience || '2_5', bio: p.bio || '', online: false, urgent: p.urgent,
      pos: F.pro.pos || null, avail: p.avail, works: p.works, rejectReason: null, commissionSettled: 0, services: [],
      cni: { number: p.cni.toUpperCase(), expiry: p.expiry, recto: p.recto, verso: p.verso, selfie: p.selfie },
      rating: 0, reviewsCount: 0, missions: 0, accepted: 100, earningsToday: 0, earningsWeek: 0, commissionDue: 0,
    });
    const errs = await save(true);
    if (errs.length) return toast(t('server_error'), 6000);
    if (PW) { await setPassword(PW); PW = ''; }
    notifyEvent('new_artisan');
    sessionFromProfile();
    sessionStorage.removeItem('maalem-flow'); Object.keys(F).forEach(k => delete F[k]);
    go('pro/pending');
  },
};

function afterSignIn() {
  const mine = me();
  delete F.mode; keep();
  if (mine) { sessionFromProfile(); toast(t('hello', { name: mine.firstName })); return go(''); }
  go(F.role === 'artisan' ? 'signup/pro/1' : 'signup/client');
}
// Résultat de la vérification d'identité (au retour de Didit ou sur demande)
export async function kycCheck(verbose = false) {
  const r = await callFunction('kyc-check');
  if (r.error) { if (verbose) toast(t('kyc_error'), 5000); return r; }
  const a = artisan(db.uid);
  if (a?.cni) a.cni.kycStatus = r.status;
  const { reloadAll } = await import('../store.js');
  await reloadAll();
  if (r.status === 'Approved') toast(t('kyc_ok'), 6000);
  else if (r.status === 'Declined') toast(t('kyc_declined'), 7000);
  else if (verbose) toast(t('kycs_' + String(r.status || 'none').toLowerCase().replace(/\s+/g, '_')) || r.status, 5000);
  rerender();
  return r;
}

function cleanPhone(v) {
  const p = String(v || '').replace(/\D/g, '').replace(/^212/, '').replace(/^0/, '');
  return /^[5-7]\d{8}$/.test(p) ? p : null;
}
function emailError(e) {
  const m = String(e?.message || '');
  if (/rate|limit|too many/i.test(m)) return t('email_rate');
  if (/fetch|network/i.test(m)) return t('offline_error');
  return t('email_send_error');
}
