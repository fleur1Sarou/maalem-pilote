// Maalem — fonction « kyc-check »
// Lit le résultat de la vérification Didit et met à jour le dossier de l'artisan :
//   Approved  → compte activé automatiquement
//   Declined  → dossier refusé (l'administration peut revenir dessus)
//   autre     → reste « en attente » (vérification manuelle par l'administration)
// Appelée par l'artisan au retour de Didit, ou par l'administration (avec { uid }).
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const first = (v: unknown) => (Array.isArray(v) ? v[0] : v) as Record<string, any> | undefined;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = await admin.auth.getUser(jwt);
    if (!user) return json({ error: 'not_signed_in' }, 401);

    const body = await req.json().catch(() => ({}));
    let uid = user.id;
    if (body.uid && body.uid !== user.id) {
      const { data: me } = await admin.from('profiles').select('role').eq('id', user.id).maybeSingle();
      if (me?.role !== 'admin') return json({ error: 'admin_only' }, 403);
      uid = body.uid;
    }

    const key = Deno.env.get('DIDIT_API_KEY');
    if (!key) return json({ error: 'not_configured' }, 501);
    const { data: priv } = await admin.from('artisan_private').select('kyc_session').eq('user_id', uid).maybeSingle();
    if (!priv?.kyc_session) return json({ status: 'none' });

    const r = await fetch(`https://verification.didit.me/v3/session/${priv.kyc_session}/decision/`, { headers: { 'x-api-key': key } });
    const d = await r.json();
    if (!r.ok) return json({ error: 'didit_error', detail: d }, 502);
    if (d.vendor_data && d.vendor_data !== uid) return json({ error: 'mismatch' }, 400);

    const status: string = d.status || 'Unknown';
    const idv = first(d.id_verifications) || first(d.id_verification) || {};
    const face = first(d.face_matches) || first(d.face_match) || {};
    const live = first(d.liveness_checks) || first(d.liveness) || {};
    const result = {
      status,
      checked_at: new Date().toISOString(),
      first_name: idv.first_name ?? null,
      last_name: idv.last_name ?? null,
      document_type: idv.document_type ?? null,
      document_number: idv.document_number ?? null,
      expiration_date: idv.expiration_date ?? null,
      id_status: idv.status ?? null,
      face_match_status: face.status ?? null,
      face_match_score: face.score ?? null,
      liveness_status: live.status ?? null,
    };
    await admin.from('artisan_private').update({ kyc_status: status, kyc_result: result }).eq('user_id', uid);

    if (status === 'Approved') {
      await admin.from('artisans').update({ status: 'approved', online: true, reject_reason: null }).eq('user_id', uid).eq('status', 'pending');
    } else if (status === 'Declined') {
      await admin.from('artisans')
        .update({ status: 'rejected', reject_reason: "La vérification automatique de votre identité n'a pas abouti. Vous pouvez recommencer ou contacter l'équipe Maalem." })
        .eq('user_id', uid).eq('status', 'pending');
    }
    return json({ status, result });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
