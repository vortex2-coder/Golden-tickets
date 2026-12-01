import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import { isValidEmail } from '@/lib/format';

export const dynamic = 'force-dynamic';
export async function POST(request: NextRequest) {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ message: 'Invalid request.' }, { status: 400 }); }
  const email = typeof body === 'object' && body !== null && 'email' in body && typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!isValidEmail(email)) return NextResponse.json({ message: 'Enter a valid email address.' }, { status: 400 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ message: 'My Tickets is not connected yet. Please try again later.' }, { status: 503 });
  // Eligibility is based only on server-recorded paid orders, never browser redirects.
  const { data, error } = await supabase.from('orders').select('id').eq('buyer_email_normalized', email).eq('payment_status', 'paid').limit(1);
  if (error) return NextResponse.json({ message: 'We could not verify your purchase right now.' }, { status: 503 });
  if (!data?.length) return NextResponse.json({ eligible: false, message: 'No successful ticket purchase was found for this email. Please explore events and purchase a ticket first.' }, { status: 404 });
  return NextResponse.json({ eligible: true });
}
