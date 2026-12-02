import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const migrationPath = resolve(import.meta.dirname, '..', 'supabase', 'migrations', '20261202000000_integrated_portals.sql');
const migration = await readFile(migrationPath, 'utf8');

test('portal commerce adapters use the customer commerce tables', () => {
  assert.doesNotMatch(migration, /create table(?: if not exists)? public\.(?:gr_events|gr_ticket_sales|gr_financial_ledger|gr_payout_requests|organiser_events|organiser_ticket_categories|organiser_purchases|organiser_tickets)\b/i);
  assert.match(migration, /create or replace view public\.organiser_purchases[\s\S]*?from public\.orders o\s+join public\.order_items oi/i);
  assert.match(migration, /create or replace view public\.organiser_events[\s\S]*?from public\.events e/i);
});

test('purchase mutations remain disabled and service-role-only', () => {
  assert.match(migration, /payment_provider_enabled boolean not null default false/);
  assert.match(migration, /revoke all on function public\.record_confirmed_organiser_purchase\([\s\S]*?\) from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.record_confirmed_organiser_purchase\([\s\S]*?\) to service_role/i);
  assert.doesNotMatch(migration, /grant execute on function public\.record_confirmed_organiser_purchase\([\s\S]*?\) to authenticated/i);
});

test('organiser applications require a verified Supabase Auth email', () => {
  assert.match(migration, /create or replace function public\.gr_current_user_email_verified\(\)[\s\S]*?from users u[\s\S]*?u\.email_confirmed_at is not null/i);
  assert.match(migration, /organiser_applications_insert_verified_user[\s\S]*?public\.gr_current_user_email_verified\(\)/i);
});
