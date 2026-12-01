import { NextResponse } from 'next/server';

// Intentionally fail-closed until verified-purchase account activation and email confirmation are wired to Supabase Auth.
export async function POST() {
  return NextResponse.json({ message: 'Account activation is not enabled yet. GoldenReward must finish configuring verified-purchase email authentication before this feature can be used.' }, { status: 503 });
}
