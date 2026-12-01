import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const file = async (path) => readFile(resolve(root, path), 'utf8');

test('admin migrations extend canonical commerce tables instead of duplicating them', async () => {
  const migration = await file('supabase/migrations/20261201113100_superadmin_workflows.sql');
  for (const duplicate of ['gr_events', 'gr_customers', 'gr_ticket_sales', 'gr_event_ticket_categories', 'gr_tickets']) {
    assert.doesNotMatch(migration, new RegExp(`create\\s+table\\s+(if\\s+not\\s+exists\\s+)?public\\.${duplicate}`, 'i'));
  }
  for (const canonical of ['public.events', 'public.orders', 'public.order_items', 'public.ticket_types', 'public.tickets']) {
    assert.ok(migration.includes(canonical), `Expected canonical table ${canonical} to be used.`);
  }
});

test('privileged helper functions are not callable directly and payout settlement is absent', async () => {
  const migration = await file('supabase/migrations/20261201113100_superadmin_workflows.sql');
  assert.match(migration, /revoke all on function public\.gr_write_audit[\s\S]+?from public, anon, authenticated/i);
  assert.match(migration, /revoke all on function public\.gr_notify[\s\S]+?from public, anon, authenticated/i);
  assert.doesNotMatch(migration, /gr_record_payout_settlement/i);
  assert.match(migration, /Only an active Super Admin can change permissions/);
  assert.match(migration, /Only an active Super Admin can provision administrators/);
});

test('organiser assignment response fails closed when the assigned identity is absent', async () => {
  const migration = await file('supabase/migrations/20261201113100_superadmin_workflows.sql');
  assert.match(migration, /coalesce\(organiser_row\.auth_user_id = auth\.uid\(\), false\)/);
  assert.match(migration, /if not \(is_assigned_organiser or public\.gr_has_permission\('events\.review'\)\) then raise exception 'Permission denied'/);
});

test('event writes use audited workflow RPCs instead of browser table mutations', async () => {
  const eventsPage = await file('app/admin/events/page.tsx');
  const actions = await file('app/admin/events/workflows/workflow-actions.ts');
  const migration = await file('supabase/migrations/20261201113100_superadmin_workflows.sql');
  assert.doesNotMatch(eventsPage, /\.from\(["']events["']\)\.(insert|update|upsert)/);
  assert.match(actions, /createEvent\(/);
  assert.match(migration, /create or replace function public\.gr_create_event/);
  assert.match(migration, /perform public\.gr_write_audit\('event\.created'/);
});

test('customer history uses opaque UUID keys and never selects QR token hashes', async () => {
  const migration = await file('supabase/migrations/20261201113100_superadmin_workflows.sql');
  const workflow = await file('lib/admin-workflows.ts');
  assert.match(migration, /create table if not exists public\.gr_customer_keys[\s\S]+?id uuid primary key default gen_random_uuid\(\)/i);
  assert.match(migration, /create or replace function public\.gr_customer_purchase_history\(p_customer uuid\)/);
  assert.match(workflow, /p_customer: validUuid\(customerId, "Customer history key"\)/);
  assert.doesNotMatch(migration, /qr_token_hash/);
});

test('administrator navigation uses the notifications route and no fake unread marker', async () => {
  const shell = await file('components/AdminShell.tsx');
  assert.match(shell, /href="\/admin\/notifications"/);
  assert.doesNotMatch(shell, /text-\[9px\].*>!<\/span>/);
  assert.match(shell, /unreadNotifications > 0/);
});
