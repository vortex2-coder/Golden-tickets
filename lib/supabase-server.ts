import 'server-only';
import { createClient } from '@supabase/supabase-js';

export function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  // Server-only helper. Never import this module into a Client Component.
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { 'X-Client-Info': 'goldenreward-customer-portal' } },
  });
}

export function getSupabaseAdminOrThrow() {
  const client = getSupabaseAdmin();
  if (!client) throw new Error('Supabase server credentials are not configured.');
  return client;
}
