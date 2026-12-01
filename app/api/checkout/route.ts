import { NextResponse } from 'next/server';

// No gateway has been selected. Do not accept fake payment confirmations or issue tickets.
export async function POST() {
  return NextResponse.json({ error: 'Checkout is unavailable until a payment provider is selected and securely integrated.' }, { status: 503 });
}
