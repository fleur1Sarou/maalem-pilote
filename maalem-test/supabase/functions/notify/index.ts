// Maalem — fonction « notify » : envoie les e-mails automatiques (via Brevo)
// Appelée par l'application après chaque étape importante d'une demande.
// Secrets : BREVO_API_KEY (obligatoire), SITE_URL, MAIL_FROM, ADMIN_EMAIL (facultatifs)
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const SITE = (Deno.env.get('SITE_URL') || 'https://maalem-pilote-maalem-test.vercel.app').replace(/\/$/, '');
const FROM = Deno.env.get('MAIL_FROM') || 'ziaratounassouma@gmail.com';
const ADMIN = Deno.env.get('ADMIN_EMAIL') || 'ziaratounassouma@gmail.com';
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const CAT: Record<string, string> = { plomberie: 'Plomberie', electricite: 'Électricité', menuiserie: 'Menuiserie', peinture: 'Peinture', clim: 'Climatisation', serrurerie: 'Serrurerie', cuisine: 'Cuisine maison', menage: 'Ménage' };
const cat = (c: string) => CAT[c] || c;
const money = (n: number) => `${Math.round(n || 0).toLocaleString('fr-FR')} MAD`;
const total = (q: any) => q ? (Number(q.labor) || 0) + (Number(q.parts) || 0) : 0;

function page(title: string, text: string, link: string, button: string) {
  return `<!doctype html><html><body style="margin:0;background:#F4F1EA;font-family:Arial,sans-serif;color:#1C2421">
  <div style="max-width:520px;margin:0 auto;padding:24px">
    <div style="font-size:22px;font-weight:bold;color:#0E5A4A;margin-bottom:16px">maalem</div>
    <div style="background:#fff;border-radius:16px;padding:22px">
      <h1 style="font-size:20px;margin:0 0 10px">${title}</h1>
      <p style="font-size:15px;line-height:1.5;margin:0 0 18px">${text}</p>
      <a href="${link}" style="display:inline-block;background:#0E5A4A;color:#fff;text-decoration:none;padding:12px 18px;border-radius:12px;font-weight:bold">${button}</a>
    </div>
    <p style="font-size:12px;color:#6B726F;margin-top:16px">Phase de test Maalem. Vous recevez cet e-mail car vous avez un compte sur Maalem.</p>
  </div></body></html>`;
}

async function send(admin: any, rid: string | null, event: string, to: string, subject: string, html: string) {
  if (!to) return false;
  // Anti-doublon : un seul e-mail par demande, étape et destinataire
  const { error: dup } = await admin.from('mail_log').insert({ request_id: rid, event, recipient: to });
  if (dup) return false;
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': Deno.env.get('BREVO_API_KEY')!, 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: { name: 'Maalem', email: FROM }, to: [{ email: to }], subject, htmlContent: html }),
  });
  if (!r.ok) {
    const detail = (await r.text()).slice(0, 300);
    await admin.from('mail_log').update({ ok: false, detail }).match({ request_id: rid, event, recipient: to });
    return false;
  }
  return true;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    if (!Deno.env.get('BREVO_API_KEY')) return json({ error: 'not_configured' }, 501);
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = await admin.auth.getUser(jwt);
    if (!user) return json({ error: 'not_signed_in' }, 401);
    const { event, rid } = await req.json().catch(() => ({}));

    // Nouveau dossier de prestataire → l'administration
    if (event === 'new_artisan') {
      const { data: p } = await admin.from('profiles').select('first_name,last_name,role').eq('id', user.id).maybeSingle();
      if (p?.role !== 'artisan') return json({ error: 'forbidden' }, 403);
      const ok = await send(admin, 'pro:' + user.id, event, ADMIN, `Nouveau dossier maalem : ${p.first_name} ${p.last_name || ''}`,
        page('Nouveau dossier à valider', `${esc(p.first_name)} ${esc(p.last_name || '')} vient de s'inscrire comme maalem.`, `${SITE}/#/admin?s=pros`, 'Voir le dossier'));
      return json({ sent: ok ? 1 : 0 });
    }

    const { data: r } = await admin.from('requests').select('*').eq('id', rid).maybeSingle();
    if (!r) return json({ error: 'not_found' }, 404);
    const isClient = r.client_id === user.id, isPro = r.artisan_id === user.id;
    if (!isClient && !isPro) return json({ error: 'forbidden' }, 403);
    const ids = [r.client_id, r.artisan_id].filter(Boolean);
    const { data: people } = await admin.from('profiles').select('id,email,first_name').in('id', ids);
    const P = Object.fromEntries((people || []).map((p: any) => [p.id, p]));
    const client = P[r.client_id], pro = r.artisan_id ? P[r.artisan_id] : null;
    const cLink = `${SITE}/#/request/${r.id}`, pLink = `${SITE}/#/pro/mission/${r.id}`;
    const what = `${cat(r.category)} · ${esc(r.address || '')}`;
    let sent = 0;
    const go = async (to: string | undefined, subject: string, html: string) => { if (to && await send(admin, r.id, event, to, subject, html)) sent++; };

    switch (event) {
      case 'new_request': {
        if (!isClient || r.status !== 'searching') break;
        const { data: list } = await admin.rpc('matching_artisans', { rid: r.id });
        for (const a of (list || []).slice(0, 30))
          await go(a.email, `Nouvelle demande : ${cat(r.category)}`, page(`Salam ${esc(a.first_name)}, une nouvelle demande vous attend`,
            `${what}. Ouvrez Maalem pour la voir et l'accepter avant un autre maalem.`, `${SITE}/#/pro/request/${r.id}`, 'Voir la demande'));
        break;
      }
      case 'assigned':
        if (isPro) await go(client?.email, `${pro?.first_name} a accepté votre demande`, page('Un maalem a accepté votre demande',
          `${esc(pro?.first_name)} prépare son diagnostic et son devis. Il peut vous écrire ou vous appeler pour des précisions. Il ne se déplacera qu'après votre accord.`, cLink, 'Suivre ma demande'));
        break;
      case 'quote_sent':
      case 'quote_revised':
        if (isPro) await go(client?.email, event === 'quote_revised' ? 'Ajustement du devis à valider' : `Votre devis : ${money(total(r.quote))}`,
          page(event === 'quote_revised' ? 'Le maalem propose d\'ajuster le devis' : 'Votre devis est prêt',
            `${esc(pro?.first_name)} propose ${money(total(r.quote))} pour ${what}. Acceptez ou refusez dans l'application${event === 'quote_revised' ? ' : sans votre accord, le devis de départ reste valable' : ' (refuser est gratuit)'}.`, cLink, 'Voir le devis'));
        break;
      case 'quote_accepted':
        if (isClient) await go(pro?.email, 'Devis accepté : vous pouvez y aller', page('Le client a accepté votre devis',
          `${esc(client?.first_name)} a accepté ${money(total(r.quote))} pour ${what}. Le rendez-vous est confirmé.`, pLink, 'Voir la mission'));
        break;
      case 'quote_refused':
        if (isClient) await go(pro?.email, 'Devis refusé', page('Le client a refusé le devis',
          `Pour ${what}. Motif : ${esc(r.refuse_reason || 'non précisé')}. Aucun frais de part et d'autre.`, pLink, 'Voir la demande'));
        break;
      case 'on_way':
        if (isPro) await go(client?.email, `${pro?.first_name} est en route`, page(`${esc(pro?.first_name)} est en route`,
          'Suivez son arrivée en direct sur la carte.', cLink, 'Suivre son arrivée'));
        break;
      case 'done':
        if (isPro) await go(client?.email, 'Travaux terminés : réglez et notez', page('Les travaux sont terminés',
          `Réglez le solde à ${esc(pro?.first_name)} et donnez votre avis : il aide les autres clients.`, cLink, 'Payer et noter'));
        break;
      case 'cancelled': {
        const other = isClient ? pro : client;
        const who = isClient ? client?.first_name : pro?.first_name;
        const txt = `${esc(who)} a annulé : ${what}. Motif : ${esc(r.cancel_reason || 'non précisé')}.`;
        if (other) await go(other.email, 'Demande annulée', page('Demande annulée', txt, isClient ? pLink : cLink, 'Voir'));
        await go(ADMIN, `[Maalem] Annulation ${r.id}`, page('Annulation', txt, `${SITE}/#/admin?s=orders`, 'Voir les commandes'));
        break;
      }
      default:
        return json({ error: 'unknown_event' }, 400);
    }
    return json({ sent });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
