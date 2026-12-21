// Maalem — fonction « kyc-start »
// Crée une session de vérification d'identité Didit (CNIE + selfie animé + comparaison du visage)
// pour l'artisan connecté, et renvoie l'adresse où il fait la vérification.
// Secrets à créer dans Supabase > Edge Functions > Secrets : DIDIT_API_KEY, DIDIT_WORKFLOW_ID, SITE_URL
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = await admin.auth.getUser(jwt);
    if (!user) return json({ error: 'not_signed_in' }, 401);

    const { data: art } = await admin.from('artisans').select('user_id, status').eq('user_id', user.id).maybeSingle();
    if (!art) return json({ error: 'not_artisan' }, 400);
    if (art.status === 'approved') return json({ status: 'Approved' });
    if (art.status === 'suspended') return json({ error: 'suspended' }, 403);
    if (art.status === 'rejected') {
      // Nouvel essai possible seulement si le refus venait de la vérification automatique
      const { data: p } = await admin.from('artisan_private').select('kyc_status').eq('user_id', user.id).maybeSingle();
      if (p?.kyc_status !== 'Declined') return json({ error: 'rejected_by_team' }, 403);
      await admin.from('artisans').update({ status: 'pending', reject_reason: null }).eq('user_id', user.id);
    }

    const key = Deno.env.get('DIDIT_API_KEY'), workflow = Deno.env.get('DIDIT_WORKFLOW_ID');
    if (!key || !workflow) return json({ error: 'not_configured' }, 501);
    const site = (Deno.env.get('SITE_URL') || '').replace(/\/$/, '');
    if (!site) return json({ error: 'site_url_missing' }, 501);

    const r = await fetch('https://verification.didit.me/v3/session/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': key },
      body: JSON.stringify({ workflow_id: workflow, vendor_data: user.id, callback: site + '/?kyc=done', language: 'fr' }),
    });
    const s = await r.json();
    if (!r.ok || !s.url) return json({ error: 'didit_error', detail: s }, 502);

    await admin.from('artisan_private').upsert({ user_id: user.id, kyc_session: s.session_id, kyc_status: s.status });
    return json({ url: s.url, status: s.status });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
