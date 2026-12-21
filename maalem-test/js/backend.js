// Connexion à Supabase (base de données partagée entre tous les téléphones)
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const configured = !!window.__MOCK_SB__ || (/^https:\/\/.+\.supabase\.co\/?$/.test(SUPABASE_URL) && !SUPABASE_ANON_KEY.includes('VOTRE'));

let client = null;
export async function getClient() {
  if (client) return client;
  if (window.__MOCK_SB__) return (client = window.__MOCK_SB__);
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  client = createClient(SUPABASE_URL.replace(/\/$/, ''), SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'maalem-auth' },
    realtime: { params: { eventsPerSecond: 5 } },
  });
  return client;
}
