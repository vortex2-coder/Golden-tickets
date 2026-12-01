import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';
export async function GET() {
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ events: [] });
  const { data, error } = await supabase.from('events_public').select('*').eq('published', true).gte('starts_at', new Date().toISOString()).order('starts_at').limit(50);
  if (error) return NextResponse.json({ error: 'Unable to load events.' }, { status: 503 });
  return NextResponse.json({ events: data ?? [] }, { headers: { 'Cache-Control': 'no-store' } });
}
