// Maalem — fonction « alerts » : prévient l'administration des demandes bloquées.
// À lancer toutes les 10 minutes par une tâche planifiée (Integrations > Cron).
// Sans risque si elle est appelée plus souvent : chaque alerte n'est envoyée qu'une fois.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SITE = (Deno.env.get('SITE_URL') || 'https://maalem-pilote-maalem-test.vercel.app').replace(/\/$/, '');
const FROM = Deno.env.get('MAIL_FROM') || 'ziaratounassouma@gmail.com';
const ADMIN = Deno.env.get('ADMIN_EMAIL') || 'ziaratounassouma@gmail.com';
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

Deno.serve(async () => {
  if (!Deno.env.get('BREVO_API_KEY')) return new Response('not_configured', { status: 501 });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const now = Date.now(), since = new Date(now - 48 * 3600e3).toISOString();
  const { data: rows } = await admin.from('requests').select('id,category,address,status,status_at,created_at')
    .in('status', ['searching', 'quote', 'assigned']).gte('created_at', since);
  const limits: Record<string, [number, string]> = {
    searching: [15, 'Demande sans maalem depuis plus de 15 minutes'],
    assigned: [60, 'Devis pas encore envoyé, plus d\'1 heure après acceptation'],
    quote: [120, 'Devis sans réponse du client depuis plus de 2 heures'],
  };
  let sent = 0;
  for (const r of rows || []) {
    const [min, label] = limits[r.status];
    const at = new Date(r.status_at || r.created_at).getTime();
    if (now - at < min * 60e3) continue;
    const event = 'alert_' + r.status;
    const { error: dup } = await admin.from('mail_log').insert({ request_id: r.id, event, recipient: ADMIN });
    if (dup) continue;
    const html = `<div style="font-family:Arial,sans-serif;max-width:520px"><h2 style="color:#0E5A4A">${label}</h2>
      <p>Demande <b>${esc(r.id)}</b> · ${esc(r.category)} · ${esc(r.address)}</p>
      <p><a href="${SITE}/#/admin?s=orders">Ouvrir l'administration</a></p></div>`;
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': Deno.env.get('BREVO_API_KEY')!, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: 'Maalem alertes', email: FROM }, to: [{ email: ADMIN }], subject: `[Maalem] ${label} (${r.id})`, htmlContent: html }),
    });
    if (res.ok) sent++;
    else await admin.from('mail_log').update({ ok: false, detail: (await res.text()).slice(0, 300) }).match({ request_id: r.id, event, recipient: ADMIN });
  }
  return new Response(JSON.stringify({ checked: rows?.length || 0, sent }), { headers: { 'Content-Type': 'application/json' } });
});
