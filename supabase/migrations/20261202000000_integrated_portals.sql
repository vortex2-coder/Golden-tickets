-- Apply after supabase/schema.sql. This migration extends the customer commerce
-- model; portal-facing views below are adapters, not duplicate commerce tables.

create extension if not exists pgcrypto;
drop view if exists public.ticket_types_public;

alter table public.events
  add column if not exists organiser_id uuid,
  add column if not exists ends_at timestamptz,
  add column if not exists status text,
  add column if not exists admin_notes text,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

alter table public.ticket_types
  alter column price_kes type numeric(12, 2) using price_kes::numeric,
  add column if not exists active boolean not null default true;

alter table public.orders
  alter column total_amount_kes type numeric(14, 2) using total_amount_kes::numeric,
  add column if not exists buyer_name text,
  add column if not exists provider_transaction_id text;

alter table public.order_items
  alter column unit_price_kes type numeric(12, 2) using unit_price_kes::numeric,
  alter column line_total_kes type numeric(14, 2) using line_total_kes::numeric;

create unique index if not exists orders_provider_transaction_id_uidx
  on public.orders (payment_provider, provider_transaction_id)
  where provider_transaction_id is not null;

update public.events
set status = case when published then 'published' else 'draft' end
where status is null;

alter table public.events alter column status set default 'draft';
alter table public.events alter column status set not null;
alter table public.events drop constraint if exists events_portal_status_check;
alter table public.events add constraint events_portal_status_check check (
  status in (
    'draft', 'pending_admin_review', 'pending_organiser', 'changes_requested',
    'declined', 'approved', 'published', 'suspended', 'cancelled', 'completed'
  )
);

create table if not exists public.admin_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('super_admin', 'finance', 'operations', 'support')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.gr_admin_permissions (
  permission_key text primary key,
  description text not null
);

create table if not exists public.gr_admin_role_permissions (
  role text not null check (role in ('super_admin', 'finance', 'operations', 'support')),
  permission_key text not null references public.gr_admin_permissions(permission_key) on delete cascade,
  primary key (role, permission_key)
);

create table if not exists public.gr_admin_user_permissions (
  user_id uuid not null references auth.users(id) on delete cascade,
  permission_key text not null references public.gr_admin_permissions(permission_key) on delete cascade,
  granted boolean not null,
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, permission_key)
);

insert into public.gr_admin_permissions (permission_key, description) values
  ('dashboard.read', 'View platform dashboard summaries'),
  ('events.read', 'View event records'),
  ('events.manage', 'Create and manage platform events'),
  ('events.review', 'Review organiser event proposals'),
  ('organisers.read', 'View organiser accounts'),
  ('organisers.manage', 'Review and manage organiser accounts'),
  ('customers.read', 'View customer records and purchase history'),
  ('funds.read', 'View verified collections, payouts and reconciliation'),
  ('payouts.review', 'Review payout requests'),
  ('commissions.manage', 'Review commission summaries'),
  ('audit.read', 'View administrative audit history'),
  ('settings.manage', 'View and manage platform settings'),
  ('admins.manage', 'Provision administrators and permission overrides')
on conflict (permission_key) do update set description = excluded.description;

insert into public.gr_admin_role_permissions (role, permission_key) values
  ('finance', 'dashboard.read'),
  ('finance', 'events.read'),
  ('finance', 'funds.read'),
  ('finance', 'payouts.review'),
  ('finance', 'commissions.manage'),
  ('finance', 'audit.read'),
  ('operations', 'dashboard.read'),
  ('operations', 'events.read'),
  ('operations', 'events.manage'),
  ('operations', 'organisers.read'),
  ('operations', 'audit.read'),
  ('support', 'dashboard.read'),
  ('support', 'events.read'),
  ('support', 'customers.read'),
  ('support', 'audit.read')
on conflict do nothing;

create table if not exists public.gr_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_role text,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  reason text,
  outcome text not null default 'success',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists gr_audit_logs_created_at_idx
  on public.gr_audit_logs (created_at desc);

create table if not exists public.gr_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid references auth.users(id) on delete cascade,
  title text not null,
  body text not null,
  target_path text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.gr_event_status_history (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete restrict,
  actor_user_id uuid references auth.users(id) on delete set null,
  previous_status text not null,
  new_status text not null,
  reason text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.gr_platform_settings (
  setting_key text primary key,
  setting_value jsonb not null,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.gr_reconciliation_runs (
  id uuid primary key default gen_random_uuid(),
  period_start timestamptz not null,
  period_end timestamptz not null,
  expected_minor bigint not null,
  ledger_minor bigint not null,
  variance_minor bigint not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (period_end > period_start)
);

create table if not exists public.gr_commission_rules (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events(id) on delete cascade,
  basis_points integer not null check (basis_points between 0 and 10000),
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.organiser_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.events
  drop constraint if exists events_organiser_id_fkey;
alter table public.events
  add constraint events_organiser_id_fkey
  foreign key (organiser_id) references public.organiser_profiles(id) on delete restrict;

create table if not exists public.organiser_access_applications (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text not null,
  purpose text not null,
  status text not null default 'pending_review'
    check (status in ('pending_review', 'approved_awaiting_password', 'rejected')),
  decision_reason text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.organiser_event_proposals (
  id uuid primary key default gen_random_uuid(),
  organiser_id uuid not null references public.organiser_profiles(id) on delete restrict,
  event_id uuid unique references public.events(id) on delete restrict,
  title text not null,
  description text,
  venue text not null,
  city text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz,
  poster_url text,
  status text not null default 'submitted'
    check (status in ('submitted', 'under_review', 'changes_requested', 'declined', 'approved')),
  decision_reason text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

create table if not exists public.organiser_proposed_ticket_categories (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.organiser_event_proposals(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  price_minor bigint not null check (price_minor >= 0),
  quantity_total integer not null check (quantity_total >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.platform_financial_config (
  id smallint primary key default 1 check (id = 1),
  payment_provider_enabled boolean not null default false,
  payout_provider_enabled boolean not null default false,
  commission_basis_points integer not null default 0
    check (commission_basis_points between 0 and 10000),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.platform_financial_config (id)
values (1)
on conflict (id) do nothing;

create table if not exists public.organiser_ledger (
  id uuid primary key default gen_random_uuid(),
  organiser_id uuid not null references public.organiser_profiles(id) on delete restrict,
  event_id uuid references public.events(id) on delete restrict,
  order_id uuid references public.orders(id) on delete restrict,
  payout_id uuid,
  entry_type text not null check (
    entry_type in ('gross_collection', 'commission', 'transaction_cost', 'organiser_share', 'payout_paid', 'refund', 'adjustment')
  ),
  amount_minor bigint not null,
  description text not null,
  reference text,
  idempotency_key text unique,
  created_at timestamptz not null default now()
);

create index if not exists organiser_ledger_owner_event_idx
  on public.organiser_ledger (organiser_id, event_id, created_at desc);

create table if not exists public.organiser_payouts (
  id uuid primary key default gen_random_uuid(),
  organiser_id uuid not null references public.organiser_profiles(id) on delete restrict,
  event_id uuid references public.events(id) on delete restrict,
  amount_minor bigint not null check (amount_minor > 0),
  destination_label text not null,
  status text not null default 'pending'
    check (status in ('pending', 'verified', 'on_hold', 'rejected', 'paid', 'failed')),
  decision_reason text,
  reviewed_by uuid references auth.users(id) on delete set null,
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  paid_at timestamptz,
  provider_reference text,
  idempotency_key text unique
);

alter table public.organiser_ledger
  drop constraint if exists organiser_ledger_payout_id_fkey;
alter table public.organiser_ledger
  add constraint organiser_ledger_payout_id_fkey
  foreign key (payout_id) references public.organiser_payouts(id) on delete restrict;

create table if not exists public.organiser_checkin_officials (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete restrict,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  deactivated_at timestamptz
);

create table if not exists public.organiser_scan_logs (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete restrict,
  official_id uuid references public.organiser_checkin_officials(id) on delete set null,
  ticket_id uuid references public.tickets(id) on delete set null,
  outcome text not null,
  detail text not null,
  scanned_at timestamptz not null default now()
);

create index if not exists organiser_scan_logs_event_scanned_idx
  on public.organiser_scan_logs (event_id, scanned_at desc);

create table if not exists public.organiser_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  organiser_id uuid references public.organiser_profiles(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  title text not null,
  body text not null,
  type text not null default 'general',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.organiser_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  organiser_id uuid references public.organiser_profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.gr_is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.admin_profiles ap
    where ap.user_id = auth.uid() and ap.is_active
  );
$$;

create or replace function public.gr_is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.admin_profiles ap
    where ap.user_id = auth.uid() and ap.is_active and ap.role = 'super_admin'
  );
$$;

create or replace function public.gr_has_permission(p_permission text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text;
  v_override boolean;
begin
  select ap.role into v_role
  from public.admin_profiles ap
  where ap.user_id = auth.uid() and ap.is_active;

  if v_role is null then
    return false;
  end if;

  if v_role = 'super_admin' then
    return true;
  end if;

  select up.granted into v_override
  from public.gr_admin_user_permissions up
  where up.user_id = auth.uid() and up.permission_key = p_permission;

  if v_override is not null then
    return v_override;
  end if;

  return exists (
    select 1 from public.gr_admin_role_permissions rp
    where rp.role = v_role and rp.permission_key = p_permission
  );
end;
$$;

create or replace function public.gr_current_organiser_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select op.id
  from public.organiser_profiles op
  where op.user_id = auth.uid() and op.active
  limit 1;
$$;

create or replace function public.gr_is_checkin_official(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.organiser_checkin_officials o
    where o.event_id = p_event_id and o.user_id = auth.uid() and o.active
  );
$$;

create or replace function public.gr_current_user_email_verified()
returns boolean
language sql
stable
security definer
set search_path = auth, pg_temp
as $$
  select exists (
    select 1 from users u
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;

create or replace function public.gr_can_manage_event(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.gr_has_permission('events.manage')
    or exists (
      select 1 from public.events e
      join public.organiser_profiles op on op.id = e.organiser_id
      where e.id = p_event_id and op.user_id = auth.uid() and op.active
    );
$$;

create or replace function public.gr_write_audit(
  p_action text,
  p_entity_type text,
  p_entity_id uuid default null,
  p_reason text default null,
  p_metadata jsonb default '{}'::jsonb,
  p_outcome text default 'success'
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_role text;
begin
  select ap.role into v_role
  from public.admin_profiles ap
  where ap.user_id = auth.uid() and ap.is_active;

  insert into public.gr_audit_logs (
    actor_user_id, actor_role, action, entity_type, entity_id, reason, outcome, metadata
  ) values (
    auth.uid(), coalesce(v_role, 'organiser'), p_action, p_entity_type,
    p_entity_id, p_reason, p_outcome, coalesce(p_metadata, '{}'::jsonb)
  ) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.gr_make_event_slug(p_title text)
returns text
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_base text;
  v_slug text;
  v_suffix integer := 1;
begin
  v_base := trim(both '-' from regexp_replace(lower(coalesce(p_title, '')), '[^a-z0-9]+', '-', 'g'));
  if v_base = '' then
    v_base := 'event';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_base, 0));
  v_slug := v_base;
  while exists (select 1 from public.events e where e.slug = v_slug) loop
    v_suffix := v_suffix + 1;
    v_slug := v_base || '-' || v_suffix::text;
  end loop;
  return v_slug;
end;
$$;

create or replace function public.gr_enforce_official_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.active then
    perform pg_advisory_xact_lock(hashtextextended(new.event_id::text, 0));
    if (
      select count(*) from public.organiser_checkin_officials o
      where o.event_id = new.event_id and o.active
    ) >= 30 then
      raise exception 'This event has reached the 30 active check-in official limit.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists organiser_checkin_official_limit on public.organiser_checkin_officials;
create trigger organiser_checkin_official_limit
before insert or update of active, event_id on public.organiser_checkin_officials
for each row execute function public.gr_enforce_official_limit();

alter table public.admin_profiles enable row level security;
alter table public.gr_admin_permissions enable row level security;
alter table public.gr_admin_role_permissions enable row level security;
alter table public.gr_admin_user_permissions enable row level security;
alter table public.gr_audit_logs enable row level security;
alter table public.gr_notifications enable row level security;
alter table public.gr_event_status_history enable row level security;
alter table public.gr_platform_settings enable row level security;
alter table public.gr_reconciliation_runs enable row level security;
alter table public.gr_commission_rules enable row level security;
alter table public.organiser_profiles enable row level security;
alter table public.organiser_access_applications enable row level security;
alter table public.organiser_event_proposals enable row level security;
alter table public.organiser_proposed_ticket_categories enable row level security;
alter table public.platform_financial_config enable row level security;
alter table public.organiser_ledger enable row level security;
alter table public.organiser_payouts enable row level security;
alter table public.organiser_checkin_officials enable row level security;
alter table public.organiser_scan_logs enable row level security;
alter table public.organiser_notifications enable row level security;
alter table public.organiser_audit_log enable row level security;

drop policy if exists admin_profiles_self_or_superadmin_read on public.admin_profiles;
create policy admin_profiles_self_or_superadmin_read on public.admin_profiles
for select to authenticated
using (user_id = auth.uid() or public.gr_is_super_admin());

drop policy if exists gr_admin_permissions_active_admin_read on public.gr_admin_permissions;
create policy gr_admin_permissions_active_admin_read on public.gr_admin_permissions
for select to authenticated using (public.gr_is_active_admin());

drop policy if exists gr_admin_role_permissions_superadmin_read on public.gr_admin_role_permissions;
create policy gr_admin_role_permissions_superadmin_read on public.gr_admin_role_permissions
for select to authenticated using (public.gr_is_super_admin());

drop policy if exists gr_admin_user_permissions_superadmin_read on public.gr_admin_user_permissions;
create policy gr_admin_user_permissions_superadmin_read on public.gr_admin_user_permissions
for select to authenticated using (public.gr_is_super_admin());

drop policy if exists gr_audit_logs_read on public.gr_audit_logs;
create policy gr_audit_logs_read on public.gr_audit_logs
for select to authenticated using (public.gr_has_permission('audit.read'));

drop policy if exists gr_notifications_recipient_read on public.gr_notifications;
create policy gr_notifications_recipient_read on public.gr_notifications
for select to authenticated using (
  recipient_user_id = auth.uid() and public.gr_is_active_admin()
);

drop policy if exists gr_event_status_history_admin_read on public.gr_event_status_history;
create policy gr_event_status_history_admin_read on public.gr_event_status_history
for select to authenticated using (public.gr_has_permission('events.read'));

drop policy if exists gr_platform_settings_admin_read on public.gr_platform_settings;
create policy gr_platform_settings_admin_read on public.gr_platform_settings
for select to authenticated using (public.gr_has_permission('settings.manage'));

drop policy if exists gr_reconciliation_runs_finance_read on public.gr_reconciliation_runs;
create policy gr_reconciliation_runs_finance_read on public.gr_reconciliation_runs
for select to authenticated using (public.gr_has_permission('funds.read'));

drop policy if exists gr_commission_rules_admin_read on public.gr_commission_rules;
create policy gr_commission_rules_admin_read on public.gr_commission_rules
for select to authenticated using (public.gr_has_permission('commissions.manage'));

drop policy if exists organiser_profiles_read on public.organiser_profiles;
create policy organiser_profiles_read on public.organiser_profiles
for select to authenticated using (
  user_id = auth.uid()
  or public.gr_has_permission('organisers.read')
  or public.gr_has_permission('organisers.manage')
);

drop policy if exists organiser_applications_insert_verified_user on public.organiser_access_applications;
create policy organiser_applications_insert_verified_user on public.organiser_access_applications
for insert to authenticated
with check (
  auth_user_id = auth.uid()
  and lower(trim(email)) = lower(coalesce(auth.jwt() ->> 'email', ''))
  and public.gr_current_user_email_verified()
);

drop policy if exists organiser_applications_owner_read on public.organiser_access_applications;
create policy organiser_applications_owner_read on public.organiser_access_applications
for select to authenticated using (
  auth_user_id = auth.uid()
  or public.gr_has_permission('organisers.manage')
);

drop policy if exists organiser_proposals_read on public.organiser_event_proposals;
create policy organiser_proposals_read on public.organiser_event_proposals
for select to authenticated using (
  organiser_id = public.gr_current_organiser_id()
  or public.gr_has_permission('events.review')
);

drop policy if exists organiser_proposed_categories_read on public.organiser_proposed_ticket_categories;
create policy organiser_proposed_categories_read on public.organiser_proposed_ticket_categories
for select to authenticated using (
  exists (
    select 1 from public.organiser_event_proposals p
    where p.id = proposal_id
      and (
        p.organiser_id = public.gr_current_organiser_id()
        or public.gr_has_permission('events.review')
      )
  )
);

drop policy if exists platform_financial_config_admin_read on public.platform_financial_config;
create policy platform_financial_config_admin_read on public.platform_financial_config
for select to authenticated using (public.gr_has_permission('settings.manage'));

drop policy if exists organiser_ledger_owner_or_finance_read on public.organiser_ledger;
create policy organiser_ledger_owner_or_finance_read on public.organiser_ledger
for select to authenticated using (
  organiser_id = public.gr_current_organiser_id()
  or public.gr_has_permission('funds.read')
);

drop policy if exists organiser_payouts_owner_or_finance_read on public.organiser_payouts;
create policy organiser_payouts_owner_or_finance_read on public.organiser_payouts
for select to authenticated using (
  organiser_id = public.gr_current_organiser_id()
  or public.gr_has_permission('funds.read')
);

drop policy if exists organiser_officials_read on public.organiser_checkin_officials;
create policy organiser_officials_read on public.organiser_checkin_officials
for select to authenticated using (
  user_id = auth.uid()
  or public.gr_can_manage_event(event_id)
  or public.gr_has_permission('organisers.manage')
);

drop policy if exists organiser_scan_logs_read on public.organiser_scan_logs;
create policy organiser_scan_logs_read on public.organiser_scan_logs
for select to authenticated using (
  exists (
    select 1 from public.organiser_checkin_officials o
    where o.id = official_id and o.user_id = auth.uid() and o.active
  )
  or public.gr_can_manage_event(event_id)
);

drop policy if exists organiser_notifications_recipient_read on public.organiser_notifications;
create policy organiser_notifications_recipient_read on public.organiser_notifications
for select to authenticated using (recipient_user_id = auth.uid());

drop policy if exists organiser_audit_owner_read on public.organiser_audit_log;
create policy organiser_audit_owner_read on public.organiser_audit_log
for select to authenticated using (
  organiser_id = public.gr_current_organiser_id()
  or public.gr_is_super_admin()
);

drop policy if exists portal_admin_or_organiser_event_read on public.events;
create policy portal_admin_or_organiser_event_read on public.events
for select to authenticated using (
  organiser_id = public.gr_current_organiser_id()
  or public.gr_has_permission('events.read')
  or public.gr_has_permission('events.manage')
  or public.gr_is_checkin_official(id)
);

drop policy if exists portal_admin_or_organiser_ticket_type_read on public.ticket_types;
create policy portal_admin_or_organiser_ticket_type_read on public.ticket_types
for select to authenticated using (
  public.gr_has_permission('events.manage')
  or public.gr_has_permission('customers.read')
  or public.gr_has_permission('funds.read')
  or public.gr_can_manage_event(event_id)
);

drop policy if exists portal_admin_or_organiser_order_read on public.orders;
create policy portal_admin_or_organiser_order_read on public.orders
for select to authenticated using (
  public.gr_has_permission('customers.read')
  or exists (
    select 1
    from public.order_items oi
    join public.ticket_types tt on tt.id = oi.ticket_type_id
    where oi.order_id = orders.id and public.gr_can_manage_event(tt.event_id)
  )
);

drop policy if exists portal_admin_or_organiser_order_item_read on public.order_items;
create policy portal_admin_or_organiser_order_item_read on public.order_items
for select to authenticated using (
  public.gr_has_permission('customers.read')
  or exists (
    select 1 from public.ticket_types tt
    where tt.id = ticket_type_id and public.gr_can_manage_event(tt.event_id)
  )
);

drop policy if exists portal_admin_or_organiser_ticket_read on public.tickets;
create policy portal_admin_or_organiser_ticket_read on public.tickets
for select to authenticated using (
  public.gr_has_permission('customers.read')
  or exists (
    select 1 from public.ticket_types tt
    where tt.id = ticket_type_id
      and (public.gr_has_permission('funds.read') or public.gr_can_manage_event(tt.event_id))
  )
  or buyer_email_normalized = lower(coalesce(auth.jwt() ->> 'email', ''))
);

revoke all on public.gr_admin_permissions, public.gr_admin_role_permissions,
  public.gr_admin_user_permissions, public.gr_audit_logs, public.gr_notifications,
  public.gr_event_status_history, public.gr_platform_settings, public.gr_reconciliation_runs,
  public.gr_commission_rules, public.organiser_access_applications,
  public.organiser_event_proposals, public.organiser_proposed_ticket_categories,
  public.platform_financial_config, public.organiser_ledger, public.organiser_payouts, public.organiser_checkin_officials,
  public.organiser_scan_logs, public.organiser_notifications, public.organiser_audit_log
from anon, authenticated;

grant select on public.admin_profiles, public.gr_admin_permissions,
  public.gr_admin_role_permissions, public.gr_admin_user_permissions,
  public.gr_audit_logs, public.gr_notifications, public.gr_event_status_history,
  public.gr_platform_settings, public.gr_reconciliation_runs, public.gr_commission_rules,
  public.organiser_profiles, public.organiser_access_applications,
  public.organiser_event_proposals, public.organiser_proposed_ticket_categories,
  public.platform_financial_config, public.organiser_ledger, public.organiser_payouts, public.organiser_checkin_officials,
  public.organiser_scan_logs, public.organiser_notifications, public.organiser_audit_log
to authenticated;

grant insert on public.organiser_access_applications to authenticated;

revoke all on public.orders, public.order_items from anon, authenticated;
grant select (
  id, order_reference, buyer_name, buyer_email, buyer_email_normalized,
  buyer_phone, currency, total_amount_kes, payment_status, payment_provider,
  provider_reference, provider_transaction_id, paid_at, created_at
) on public.orders to authenticated;
grant select (id, order_id, ticket_type_id, quantity, unit_price_kes, line_total_kes)
  on public.order_items to authenticated;

revoke all on public.tickets from anon, authenticated;
grant select (id, order_id, order_item_id, ticket_type_id, ticket_status, checked_in_at, created_at)
  on public.tickets to authenticated;

revoke all on public.ticket_types from anon;
grant select on public.ticket_types to authenticated;
grant select (id, event_id, name, description, price_kes, sales_open, active)
  on public.ticket_types to anon;

grant execute on function public.gr_is_active_admin() to authenticated;
grant execute on function public.gr_is_super_admin() to authenticated;
grant execute on function public.gr_has_permission(text) to authenticated;
grant execute on function public.gr_current_organiser_id() to authenticated;
grant execute on function public.gr_is_checkin_official(uuid) to authenticated;
grant execute on function public.gr_current_user_email_verified() to authenticated;
grant execute on function public.gr_can_manage_event(uuid) to authenticated;
revoke all on function public.gr_is_active_admin() from public, anon;
revoke all on function public.gr_is_super_admin() from public, anon;
revoke all on function public.gr_has_permission(text) from public, anon;
revoke all on function public.gr_current_organiser_id() from public, anon;
revoke all on function public.gr_is_checkin_official(uuid) from public, anon;
revoke all on function public.gr_current_user_email_verified() from public, anon;
revoke all on function public.gr_can_manage_event(uuid) from public, anon;
revoke all on function public.gr_write_audit(text, text, uuid, text, jsonb, text) from public, anon, authenticated;
revoke all on function public.gr_make_event_slug(text) from public, anon, authenticated;
revoke all on function public.gr_enforce_official_limit() from public, anon, authenticated;

create or replace view public.gr_events with (security_invoker = true) as
select e.id, e.title, e.description, e.venue, e.starts_at, e.status,
       e.organiser_id, e.poster_url as poster_path, e.created_at, e.updated_at
from public.events e;

create or replace view public.gr_organisers with (security_invoker = true) as
select op.id, op.user_id, op.full_name, op.email, op.phone, op.active,
       op.created_at
from public.organiser_profiles op;

create or replace view public.gr_customers with (security_invoker = true) as
select customers.id,
       coalesce(customers.buyer_name, '') as full_name,
       customers.email_normalized as email,
       customers.buyer_phone as phone,
       customers.created_at
from (
  select lower(trim(o.buyer_email)) as email_normalized,
         substr(encode(digest(lower(trim(o.buyer_email)), 'sha256'), 'hex'), 1, 32)::uuid as id,
         min(o.created_at) as created_at,
         (array_agg(o.buyer_name order by o.created_at desc))[1] as buyer_name,
         (array_agg(o.buyer_phone order by o.created_at desc))[1] as buyer_phone
  from public.orders o
  where trim(o.buyer_email) <> ''
  group by lower(trim(o.buyer_email))
) customers;

create or replace view public.gr_ticket_sales with (security_invoker = true) as
select t.id, tt.event_id, 'successful'::text as payment_status, t.created_at
from public.tickets t
join public.ticket_types tt on tt.id = t.ticket_type_id;

create or replace view public.gr_financial_ledger with (security_invoker = true) as
select l.id,
       case l.entry_type
         when 'gross_collection' then 'collection'
         when 'organiser_share' then 'organiser_share'
         when 'payout_paid' then 'payout'
         else l.entry_type
       end as entry_type,
       (l.amount_minor::numeric / 100)::numeric(14, 2) as amount,
       'KES'::text as currency,
       'verified'::text as entry_status,
       l.reference as provider_reference,
       l.created_at
from public.organiser_ledger l;

create or replace view public.gr_payout_requests with (security_invoker = true) as
select p.id, p.organiser_id, p.event_id,
       (p.amount_minor::numeric / 100)::numeric(14, 2) as amount,
       'KES'::text as currency,
       case p.status
         when 'pending' then 'requested'
         when 'verified' then 'approved'
         when 'paid' then 'successful'
         else p.status
       end as status,
       p.requested_at as created_at,
       p.provider_reference, p.decision_reason
from public.organiser_payouts p;

create or replace view public.gr_event_ticket_categories with (security_invoker = true) as
select tt.id, tt.event_id, tt.name, tt.description, tt.price_kes,
       tt.total_quantity, tt.reserved_quantity, tt.sold_quantity,
       tt.sales_open, tt.active, tt.created_at
from public.ticket_types tt;

create or replace view public.gr_tickets with (security_invoker = true) as
select t.id, t.order_id, t.order_item_id, t.ticket_type_id,
       t.ticket_status as status, t.checked_in_at, t.created_at,
       left(t.id::text, 12) as ticket_code
from public.tickets t;

create or replace view public.organiser_events with (security_invoker = true) as
select e.id, e.organiser_id, e.title, e.description, e.venue, e.city,
       e.starts_at, e.ends_at, e.status, e.admin_notes, e.created_at
from public.events e
where e.organiser_id is not null
union all
select p.id, p.organiser_id, p.title, p.description, p.venue, p.city,
       p.starts_at, p.ends_at, p.status, p.decision_reason as admin_notes, p.created_at
from public.organiser_event_proposals p
where p.event_id is null;

create or replace view public.organiser_ticket_categories with (security_invoker = true) as
select tt.id, tt.event_id, tt.name,
       round(tt.price_kes * 100)::bigint as price_minor,
       tt.total_quantity as quantity_total,
       tt.sold_quantity as quantity_sold,
       tt.active
from public.ticket_types tt
union all
select pc.id, pc.proposal_id as event_id, pc.name, pc.price_minor,
       pc.quantity_total, 0::integer as quantity_sold, true as active
from public.organiser_proposed_ticket_categories pc;

create or replace view public.organiser_purchases with (security_invoker = true) as
select o.id, tt.event_id,
       round(sum(oi.line_total_kes) * 100)::bigint as gross_minor,
       coalesce((
         select -sum(l.amount_minor)
         from public.organiser_ledger l
         where l.order_id = o.id and l.entry_type = 'transaction_cost'
       ), 0)::bigint as transaction_cost_minor,
       coalesce((
         select -sum(l.amount_minor)
         from public.organiser_ledger l
         where l.order_id = o.id and l.entry_type = 'commission'
       ), 0)::bigint as commission_minor,
       case o.payment_status when 'paid' then 'successful' else o.payment_status end as status,
       o.created_at as purchased_at,
       coalesce(nullif(o.buyer_name, ''), o.buyer_email) as customer_name,
       o.buyer_email as customer_email,
       o.buyer_phone as customer_phone,
       o.provider_reference as payment_reference,
       jsonb_agg(jsonb_build_object(
         'quantity', oi.quantity,
         'unit_price_minor', round(oi.unit_price_kes * 100)::bigint,
         'category', jsonb_build_object('name', tt.name)
       ) order by tt.name) as items
from public.orders o
join public.order_items oi on oi.order_id = o.id
join public.ticket_types tt on tt.id = oi.ticket_type_id
group by o.id, tt.event_id;

create or replace view public.organiser_tickets with (security_invoker = true) as
select t.id, tt.event_id, t.order_id, t.order_item_id,
       tt.id as category_id, tt.name as category_name,
       coalesce(nullif(o.buyer_name, ''), o.buyer_email) as customer_name,
       o.buyer_email as customer_email, o.buyer_phone as customer_phone,
       case t.ticket_status when 'used' then 'scanned' else t.ticket_status end as status,
       t.checked_in_at, t.created_at
from public.tickets t
join public.orders o on o.id = t.order_id
join public.ticket_types tt on tt.id = t.ticket_type_id;

grant select on public.gr_events, public.gr_organisers, public.gr_customers,
  public.gr_ticket_sales, public.gr_financial_ledger, public.gr_payout_requests,
  public.gr_event_ticket_categories, public.gr_tickets, public.organiser_events,
  public.organiser_ticket_categories, public.organiser_purchases,
  public.organiser_tickets to authenticated;

create or replace view public.ticket_types_public
with (security_invoker = false, security_barrier = true) as
select tt.id, tt.event_id, tt.name, tt.description, tt.price_kes,
       greatest(tt.total_quantity - tt.reserved_quantity - tt.sold_quantity, 0) as available_quantity,
       tt.sales_open
from public.ticket_types tt
join public.events e on e.id = tt.event_id
where e.published = true and tt.sales_open = true and tt.active;
grant select on public.events_public, public.ticket_types_public to anon, authenticated;

create or replace function public.gr_create_event(
  p_title text,
  p_description text,
  p_venue text,
  p_starts_at timestamptz,
  p_organiser uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_status text;
begin
  if not public.gr_has_permission('events.manage') then
    raise exception 'Event management permission required.';
  end if;
  if length(trim(coalesce(p_title, ''))) not between 3 and 180
     or p_starts_at is null then
    raise exception 'A valid title and event date are required.';
  end if;
  if p_organiser is not null and not exists (
    select 1 from public.organiser_profiles op
    where op.id = p_organiser and op.active
  ) then
    raise exception 'Select an active organiser.';
  end if;
  v_status := case when p_organiser is null then 'draft' else 'approved' end;
  insert into public.events (
    slug, title, description, venue, starts_at, organiser_id, status, published
  ) values (
    public.gr_make_event_slug(p_title), trim(p_title), nullif(trim(coalesce(p_description, '')), ''),
    coalesce(nullif(trim(p_venue), ''), 'Venue to be confirmed'), p_starts_at,
    p_organiser, v_status, false
  ) returning id into v_id;
  insert into public.gr_event_status_history (
    event_id, actor_user_id, previous_status, new_status, reason
  ) values (v_id, auth.uid(), 'new', v_status, 'Event created by platform administrator');
  perform public.gr_write_audit('event.created', 'event', v_id, 'Platform event created');
  return v_id;
end;
$$;

create or replace function public.gr_change_event_status(
  p_event uuid,
  p_new_status text,
  p_reason text,
  p_typed_title text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event public.events%rowtype;
begin
  if not public.gr_has_permission('events.manage') then
    raise exception 'Event management permission required.';
  end if;
  if p_new_status not in ('suspended', 'approved', 'cancelled') then
    raise exception 'Unsupported event status.';
  end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'A reason is required.';
  end if;
  select * into v_event from public.events where id = p_event for update;
  if not found then raise exception 'Event not found.'; end if;
  if v_event.title <> trim(coalesce(p_typed_title, '')) then
    raise exception 'Typed event title does not match.';
  end if;
  update public.events
  set status = p_new_status,
      published = (p_new_status = 'published'),
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      admin_notes = trim(p_reason),
      updated_at = now()
  where id = p_event;
  insert into public.gr_event_status_history (
    event_id, actor_user_id, previous_status, new_status, reason
  ) values (p_event, auth.uid(), v_event.status, p_new_status, trim(p_reason));
  perform public.gr_write_audit(
    'event.status_changed', 'event', p_event, trim(p_reason),
    jsonb_build_object('from', v_event.status, 'to', p_new_status)
  );
end;
$$;

create or replace function public.gr_review_event_proposal(
  p_event uuid,
  p_decision text,
  p_reason text,
  p_typed_title text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.gr_has_permission('events.review') then
    raise exception 'Event review permission required.';
  end if;
  if p_decision not in ('approved', 'declined') then
    raise exception 'Unsupported proposal decision.';
  end if;
  perform public.gr_change_event_status(
    p_event,
    case when p_decision = 'approved' then 'approved' else 'cancelled' end,
    p_reason,
    p_typed_title
  );
end;
$$;

create or replace function public.gr_edit_event_proposal(
  p_event uuid,
  p_title text,
  p_description text,
  p_venue text,
  p_starts_at timestamptz,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event public.events%rowtype;
begin
  if not public.gr_has_permission('events.manage') then
    raise exception 'Event management permission required.';
  end if;
  if length(trim(coalesce(p_reason, ''))) < 3
     or length(trim(coalesce(p_title, ''))) not between 3 and 180
     or p_starts_at is null then
    raise exception 'Valid event details and an edit reason are required.';
  end if;
  select * into v_event from public.events where id = p_event for update;
  if not found then raise exception 'Event not found.'; end if;
  update public.events
  set title = trim(p_title),
      slug = case when title <> trim(p_title) then public.gr_make_event_slug(p_title) else slug end,
      description = nullif(trim(coalesce(p_description, '')), ''),
      venue = coalesce(nullif(trim(p_venue), ''), 'Venue to be confirmed'),
      starts_at = p_starts_at,
      updated_at = now()
  where id = p_event;
  perform public.gr_write_audit('event.edited', 'event', p_event, p_reason);
end;
$$;

create or replace function public.gr_review_organiser_event_proposal(
  p_event_id uuid,
  p_decision text,
  p_reason text,
  p_typed_title text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_proposal public.organiser_event_proposals%rowtype;
  v_event_id uuid;
  v_category record;
begin
  if not public.gr_is_super_admin() then
    raise exception 'Super Admin permission required.';
  end if;
  if p_decision not in ('approved', 'changes_requested', 'declined')
     or length(trim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Choose a valid decision and provide a reason of at least five characters.';
  end if;
  select * into v_proposal
  from public.organiser_event_proposals
  where id = p_event_id and event_id is null
  for update;
  if not found then raise exception 'Unreviewed organiser proposal not found.'; end if;
  if v_proposal.title <> trim(coalesce(p_typed_title, '')) then
    raise exception 'Typed event title does not match.';
  end if;
  if v_proposal.status not in ('submitted', 'under_review', 'changes_requested', 'declined') then
    raise exception 'This proposal cannot be reviewed in its current state.';
  end if;

  if p_decision = 'approved' then
    insert into public.events (
      slug, title, description, venue, city, starts_at, ends_at, poster_url,
      organiser_id, status, published, reviewed_by, reviewed_at
    ) values (
      public.gr_make_event_slug(v_proposal.title), v_proposal.title,
      v_proposal.description, v_proposal.venue, v_proposal.city,
      v_proposal.starts_at, v_proposal.ends_at, v_proposal.poster_url,
      v_proposal.organiser_id, 'approved', false, auth.uid(), now()
    ) returning id into v_event_id;

    for v_category in
      select pc.name, pc.price_minor, pc.quantity_total
      from public.organiser_proposed_ticket_categories pc
      where pc.proposal_id = v_proposal.id
    loop
      insert into public.ticket_types (
        event_id, name, price_kes, total_quantity, sales_open, active
      ) values (
        v_event_id, v_category.name, v_category.price_minor::numeric / 100,
        v_category.quantity_total, false, true
      );
    end loop;
  end if;

  update public.organiser_event_proposals
  set status = p_decision,
      event_id = v_event_id,
      decision_reason = trim(p_reason),
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = v_proposal.id;

  insert into public.organiser_notifications (
    recipient_user_id, organiser_id, event_id, title, body, type
  )
  select op.user_id, op.id, v_event_id, 'Event proposal ' || p_decision,
         trim(p_reason), 'event_proposal'
  from public.organiser_profiles op
  where op.id = v_proposal.organiser_id;

  perform public.gr_write_audit(
    'organiser_event_proposal.' || p_decision,
    'organiser_event_proposal', v_proposal.id, trim(p_reason),
    jsonb_build_object('event_id', v_event_id, 'organiser_id', v_proposal.organiser_id)
  );
end;
$$;

create or replace function public.submit_organiser_event(
  p_title text,
  p_description text,
  p_venue text,
  p_city text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_poster_url text,
  p_ticket_categories jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_organiser uuid := public.gr_current_organiser_id();
  v_proposal uuid;
  v_item jsonb;
  v_price bigint;
  v_quantity integer;
begin
  if v_organiser is null then raise exception 'An active organiser profile is required.'; end if;
  if length(trim(coalesce(p_title, ''))) not between 3 and 180
     or length(trim(coalesce(p_venue, ''))) < 2
     or p_starts_at is null
     or (p_ends_at is not null and p_ends_at <= p_starts_at)
     or jsonb_typeof(p_ticket_categories) <> 'array' then
    raise exception 'Valid event details and ticket categories are required.';
  end if;
  if p_poster_url is not null and p_poster_url !~ '^https?://' then
    raise exception 'Poster URL must use HTTP or HTTPS.';
  end if;
  if jsonb_array_length(p_ticket_categories) > 30 then
    raise exception 'An event can include at most 30 proposed categories.';
  end if;

  insert into public.organiser_event_proposals (
    organiser_id, title, description, venue, city, starts_at, ends_at, poster_url
  ) values (
    v_organiser, trim(p_title), nullif(trim(coalesce(p_description, '')), ''),
    trim(p_venue), coalesce(trim(p_city), ''), p_starts_at, p_ends_at, p_poster_url
  ) returning id into v_proposal;

  for v_item in select value from jsonb_array_elements(p_ticket_categories)
  loop
    if length(trim(coalesce(v_item ->> 'name', ''))) not between 1 and 100 then
      raise exception 'Ticket category names must contain 1 to 100 characters.';
    end if;
    v_price := (v_item ->> 'price_minor')::bigint;
    v_quantity := (v_item ->> 'quantity_total')::integer;
    if v_price < 0 or v_quantity < 0 then
      raise exception 'Ticket prices and quantities cannot be negative.';
    end if;
    insert into public.organiser_proposed_ticket_categories (
      proposal_id, name, price_minor, quantity_total
    ) values (
      v_proposal, trim(v_item ->> 'name'), v_price, v_quantity
    );
  end loop;

  insert into public.gr_notifications (recipient_user_id, title, body, target_path)
  select ap.user_id, 'New organiser event proposal', trim(p_title),
         '/admin/events/proposals'
  from public.admin_profiles ap
  where ap.is_active and ap.role = 'super_admin';

  insert into public.organiser_audit_log (
    actor_user_id, organiser_id, action, entity_type, entity_id
  ) values (
    auth.uid(), v_organiser, 'event_proposal_submitted',
    'organiser_event_proposal', v_proposal
  );
  return v_proposal;
end;
$$;

create or replace function public.upsert_organiser_ticket(
  p_event_id uuid,
  p_category_id uuid,
  p_name text,
  p_price_minor bigint,
  p_quantity_total integer
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_category uuid;
  v_event public.events%rowtype;
  v_sold integer;
  v_reserved integer;
begin
  select * into v_event from public.events
  where id = p_event_id and organiser_id = public.gr_current_organiser_id()
  for update;
  if not found or v_event.status not in ('approved', 'published') then
    raise exception 'Only approved events owned by the active organiser can be edited.';
  end if;
  if length(trim(coalesce(p_name, ''))) not between 1 and 100
     or p_price_minor < 0 or p_quantity_total < 0 then
    raise exception 'Valid ticket name, price and inventory are required.';
  end if;

  if p_category_id is null then
    insert into public.ticket_types (
      event_id, name, price_kes, total_quantity, sales_open, active
    ) values (
      p_event_id, trim(p_name), p_price_minor::numeric / 100,
      p_quantity_total, v_event.published, true
    ) returning id into v_category;
  else
    select sold_quantity, reserved_quantity into v_sold, v_reserved
    from public.ticket_types
    where id = p_category_id and event_id = p_event_id
    for update;
    if not found then raise exception 'Ticket category not found for this event.'; end if;
    if p_quantity_total < v_sold + v_reserved then
      raise exception 'Inventory cannot be reduced below tickets sold or reserved.';
    end if;
    update public.ticket_types
    set name = trim(p_name),
        price_kes = p_price_minor::numeric / 100,
        total_quantity = p_quantity_total,
        active = true,
        sales_open = v_event.published
    where id = p_category_id
    returning id into v_category;
  end if;

  insert into public.organiser_audit_log (
    actor_user_id, organiser_id, action, entity_type, entity_id
  ) values (
    auth.uid(), public.gr_current_organiser_id(), 'ticket_category_saved',
    'ticket_type', v_category
  );
  return v_category;
end;
$$;

create or replace function public.publish_organiser_event(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event public.events%rowtype;
begin
  select * into v_event from public.events
  where id = p_event_id and organiser_id = public.gr_current_organiser_id()
  for update;
  if not found or v_event.status <> 'approved' then
    raise exception 'Only an approved event owned by the active organiser can be published.';
  end if;
  if not exists (
    select 1 from public.ticket_types tt
    where tt.event_id = p_event_id and tt.active and tt.total_quantity > 0
  ) then
    raise exception 'Add at least one active ticket category before publishing.';
  end if;
  update public.events
  set status = 'published', published = true, updated_at = now()
  where id = p_event_id;
  update public.ticket_types set sales_open = true
  where event_id = p_event_id and active;
  insert into public.organiser_audit_log (
    actor_user_id, organiser_id, action, entity_type, entity_id
  ) values (
    auth.uid(), public.gr_current_organiser_id(), 'event_published', 'event', p_event_id
  );
end;
$$;

create or replace function public.remove_organiser_ticket(
  p_category_id uuid,
  p_typed_name text,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_category public.ticket_types%rowtype;
begin
  if length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'A reason is required.';
  end if;
  select tt.* into v_category
  from public.ticket_types tt
  join public.events e on e.id = tt.event_id
  where tt.id = p_category_id
    and e.organiser_id = public.gr_current_organiser_id()
  for update of tt;
  if not found or v_category.name <> trim(coalesce(p_typed_name, '')) then
    raise exception 'Ticket category not found or confirmation name does not match.';
  end if;
  update public.ticket_types
  set active = false, sales_open = false
  where id = p_category_id;
  insert into public.organiser_audit_log (
    actor_user_id, organiser_id, action, entity_type, entity_id, reason
  ) values (
    auth.uid(), public.gr_current_organiser_id(), 'ticket_category_deactivated',
    'ticket_type', p_category_id, trim(p_reason)
  );
end;
$$;

create or replace function public.request_organiser_payout(
  p_event_id uuid,
  p_amount_minor bigint,
  p_destination_label text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_organiser uuid := public.gr_current_organiser_id();
  v_available bigint;
  v_id uuid;
begin
  if v_organiser is null then raise exception 'An active organiser profile is required.'; end if;
  if p_amount_minor <= 0 or length(trim(coalesce(p_destination_label, ''))) not between 2 and 120 then
    raise exception 'Enter a positive payout amount and a destination label.';
  end if;
  if p_event_id is not null and not exists (
    select 1 from public.events e where e.id = p_event_id and e.organiser_id = v_organiser
  ) then
    raise exception 'Event not found for this organiser.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_organiser::text, 0));
  select coalesce(sum(l.amount_minor), 0)
    - coalesce((
      select sum(p.amount_minor) from public.organiser_payouts p
      where p.organiser_id = v_organiser
        and (p.event_id is null or p_event_id is null or p.event_id = p_event_id)
        and p.status in ('pending', 'verified', 'on_hold')
    ), 0)
  into v_available
  from public.organiser_ledger l
  where l.organiser_id = v_organiser
    and (p_event_id is null or l.event_id = p_event_id)
    and l.entry_type in ('organiser_share', 'payout_paid', 'refund', 'adjustment');

  if p_amount_minor > v_available then
    raise exception 'Requested payout exceeds the available confirmed balance.';
  end if;

  insert into public.organiser_payouts (
    organiser_id, event_id, amount_minor, destination_label
  ) values (v_organiser, p_event_id, p_amount_minor, trim(p_destination_label))
  returning id into v_id;
  insert into public.organiser_audit_log (
    actor_user_id, organiser_id, action, entity_type, entity_id
  ) values (
    auth.uid(), v_organiser, 'payout_requested', 'payout', v_id
  );
  return v_id;
end;
$$;

create or replace function public.gr_review_payout(
  p_payout uuid,
  p_decision text,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_payout public.organiser_payouts%rowtype;
  v_status text;
begin
  if not public.gr_has_permission('payouts.review') then
    raise exception 'Payout review permission required.';
  end if;
  if p_decision not in ('approved', 'rejected', 'on_hold')
     or length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Choose a valid payout decision and provide a reason.';
  end if;
  select * into v_payout from public.organiser_payouts
  where id = p_payout for update;
  if not found or v_payout.status not in ('pending', 'on_hold') then
    raise exception 'Payout request is not awaiting review.';
  end if;
  v_status := case p_decision
    when 'approved' then 'verified'
    when 'on_hold' then 'on_hold'
    else 'rejected'
  end;
  update public.organiser_payouts
  set status = v_status, decision_reason = trim(p_reason),
      reviewed_by = auth.uid(), reviewed_at = now()
  where id = p_payout;
  insert into public.organiser_notifications (
    recipient_user_id, organiser_id, event_id, title, body, type
  )
  select op.user_id, v_payout.organiser_id, v_payout.event_id,
         'Payout request ' || p_decision, trim(p_reason), 'payout'
  from public.organiser_profiles op where op.id = v_payout.organiser_id;
  perform public.gr_write_audit(
    'payout.' || p_decision, 'payout', p_payout, trim(p_reason),
    jsonb_build_object('previous_status', v_payout.status, 'new_status', v_status)
  );
end;
$$;

create or replace function public.redeem_organiser_ticket(
  p_event_id uuid,
  p_qr_token text,
  p_official_id uuid default null
)
returns table (outcome text, detail text, ticket_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ticket public.tickets%rowtype;
  v_hash text;
  v_outcome text;
  v_detail text;
begin
  if p_official_id is null then
    if not exists (
      select 1 from public.events e
      where e.id = p_event_id and e.organiser_id = public.gr_current_organiser_id()
    ) then
      raise exception 'The active organiser is not assigned to this event.';
    end if;
  elsif not exists (
    select 1 from public.organiser_checkin_officials o
    where o.id = p_official_id and o.event_id = p_event_id
      and o.user_id = auth.uid() and o.active
  ) then
    raise exception 'The active check-in official is not assigned to this event.';
  end if;

  if length(coalesce(p_qr_token, '')) < 16 or length(p_qr_token) > 512 then
    v_outcome := 'invalid';
    v_detail := 'Invalid ticket code.';
  else
    v_hash := encode(digest(p_qr_token, 'sha256'), 'hex');
    select t.* into v_ticket
    from public.tickets t
    join public.ticket_types tt on tt.id = t.ticket_type_id
    where t.qr_token_hash = v_hash and tt.event_id = p_event_id
    for update of t;

    if not found then
      v_outcome := 'invalid';
      v_detail := 'Ticket was not found for this event.';
    elsif v_ticket.ticket_status = 'valid' then
      update public.tickets
      set ticket_status = 'used', checked_in_at = now()
      where id = v_ticket.id;
      v_outcome := 'success';
      v_detail := 'Ticket accepted.';
    elsif v_ticket.ticket_status = 'used' then
      v_outcome := 'already_used';
      v_detail := 'Ticket has already been checked in.';
    else
      v_outcome := v_ticket.ticket_status;
      v_detail := 'Ticket is not valid for entry.';
    end if;
  end if;

  insert into public.organiser_scan_logs (
    event_id, official_id, ticket_id, outcome, detail
  ) values (p_event_id, p_official_id, v_ticket.id, v_outcome, v_detail);
  return query select v_outcome, v_detail, v_ticket.id;
end;
$$;

create or replace function public.remove_checkin_official(
  p_official_id uuid,
  p_typed_name text,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_official public.organiser_checkin_officials%rowtype;
begin
  if length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'A reason is required.';
  end if;
  select o.* into v_official
  from public.organiser_checkin_officials o
  join public.events e on e.id = o.event_id
  where o.id = p_official_id and e.organiser_id = public.gr_current_organiser_id()
  for update of o;
  if not found or v_official.full_name <> trim(coalesce(p_typed_name, '')) then
    raise exception 'Official not found or confirmation name does not match.';
  end if;
  update public.organiser_checkin_officials
  set active = false, deactivated_at = now()
  where id = p_official_id;
  insert into public.organiser_audit_log (
    actor_user_id, organiser_id, action, entity_type, entity_id, reason
  ) values (
    auth.uid(), public.gr_current_organiser_id(), 'checkin_official_deactivated',
    'official', p_official_id, trim(p_reason)
  );
end;
$$;

create or replace function public.activate_organiser_after_password_setup()
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_email text;
  v_profile public.organiser_profiles%rowtype;
begin
  select lower(u.email) into v_email
  from auth.users u
  where u.id = auth.uid() and u.email_confirmed_at is not null;
  if v_email is null then
    raise exception 'A verified organiser account is required.';
  end if;
  select * into v_profile from public.organiser_profiles
  where user_id = auth.uid() and lower(email) = v_email
  for update;
  if not found then raise exception 'Approved organiser profile not found.'; end if;
  if not exists (
    select 1 from public.organiser_access_applications a
    where a.auth_user_id = auth.uid() and a.status = 'approved_awaiting_password'
  ) then
    raise exception 'Organiser application is not approved.';
  end if;
  update public.organiser_profiles set active = true, updated_at = now()
  where id = v_profile.id;
  update public.organiser_access_applications
  set status = 'approved'
  where auth_user_id = auth.uid();
end;
$$;

create or replace function public.organiser_mark_notification_read(p_notification uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.organiser_notifications
  set read_at = coalesce(read_at, now())
  where id = p_notification and recipient_user_id = auth.uid();
  if not found then raise exception 'Notification not found for this account.'; end if;
end;
$$;

create or replace function public.gr_mark_notification_read(p_notification uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.gr_notifications
  set read_at = coalesce(read_at, now())
  where id = p_notification and recipient_user_id = auth.uid()
    and public.gr_is_active_admin();
  if not found then raise exception 'Notification not found for this administrator.'; end if;
end;
$$;

create or replace function public.gr_customer_purchase_history(p_customer uuid)
returns table (
  sale_id uuid,
  event_title text,
  purchased_at timestamptz,
  paid_amount numeric,
  currency text,
  payment_status text,
  payment_reference text,
  ticket_id uuid,
  ticket_code text,
  ticket_status text,
  ticket_category text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.gr_has_permission('customers.read') then
    raise exception 'Customer history permission required.';
  end if;
  return query
  select o.id, e.title, o.created_at, oi.line_total_kes, o.currency,
         o.payment_status, o.provider_reference, t.id,
         left(t.id::text, 12), t.ticket_status, tt.name
  from public.orders o
  join public.order_items oi on oi.order_id = o.id
  join public.ticket_types tt on tt.id = oi.ticket_type_id
  join public.events e on e.id = tt.event_id
  left join public.tickets t on t.order_item_id = oi.id
  where substr(encode(digest(lower(trim(o.buyer_email)), 'sha256'), 'hex'), 1, 32)::uuid = p_customer
  order by o.created_at desc, t.created_at;
end;
$$;

create or replace function public.gr_commission_summary(
  p_start timestamptz,
  p_end timestamptz
)
returns table (
  event_id uuid,
  event_title text,
  paid_orders bigint,
  gross_minor bigint,
  commission_minor bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.gr_has_permission('commissions.manage')
     or p_end <= p_start then
    raise exception 'Commission permission and a valid time range are required.';
  end if;
  return query
  select e.id, e.title, count(distinct o.id),
         coalesce(sum(l.amount_minor) filter (where l.entry_type = 'gross_collection'), 0)::bigint,
         coalesce(-sum(l.amount_minor) filter (where l.entry_type = 'commission'), 0)::bigint
  from public.events e
  left join public.organiser_ledger l on l.event_id = e.id
    and l.created_at >= p_start and l.created_at < p_end
  left join public.orders o on o.id = l.order_id and o.payment_status = 'paid'
  where public.gr_has_permission('commissions.manage')
  group by e.id, e.title
  order by e.title;
end;
$$;

create or replace function public.gr_start_reconciliation(
  p_start timestamptz,
  p_end timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_expected bigint;
  v_ledger bigint;
  v_id uuid;
begin
  if not public.gr_has_permission('funds.read') or p_end <= p_start then
    raise exception 'Finance permission and a valid time range are required.';
  end if;
  select coalesce(round(sum(o.total_amount_kes) * 100), 0)::bigint
  into v_expected
  from public.orders o
  where o.payment_status = 'paid' and o.paid_at >= p_start and o.paid_at < p_end;
  select coalesce(sum(l.amount_minor), 0)::bigint
  into v_ledger
  from public.organiser_ledger l
  where l.entry_type = 'gross_collection'
    and l.created_at >= p_start and l.created_at < p_end;
  insert into public.gr_reconciliation_runs (
    period_start, period_end, expected_minor, ledger_minor, variance_minor, created_by
  ) values (
    p_start, p_end, v_expected, v_ledger, v_expected - v_ledger, auth.uid()
  ) returning id into v_id;
  perform public.gr_write_audit(
    'financial.reconciliation_started', 'reconciliation', v_id,
    'Compared paid customer orders with confirmed collection ledger entries.',
    jsonb_build_object('expected_minor', v_expected, 'ledger_minor', v_ledger)
  );
  return v_id;
end;
$$;

create or replace function public.record_confirmed_organiser_purchase(
  p_event_id uuid,
  p_buyer_name text,
  p_buyer_email text,
  p_buyer_phone text,
  p_provider text,
  p_provider_transaction_id text,
  p_items jsonb,
  p_transaction_cost_minor bigint default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event public.events%rowtype;
  v_item jsonb;
  v_ticket_type public.ticket_types%rowtype;
  v_quantity integer;
  v_total numeric(14, 2) := 0;
  v_total_minor bigint;
  v_commission_minor bigint;
  v_commission_bps integer;
  v_order uuid;
  v_order_item uuid;
  v_token text;
  v_tickets jsonb := '[]'::jsonb;
  v_ticket uuid;
  v_existing uuid;
begin
  if not exists (
    select 1 from public.platform_financial_config c
    where c.id = 1 and c.payment_provider_enabled
  ) then
    raise exception 'Payment processing is disabled until a provider is configured and verified.';
  end if;
  if length(trim(coalesce(p_provider, ''))) not between 2 and 60
     or length(trim(coalesce(p_provider_transaction_id, ''))) not between 3 and 200
     or p_transaction_cost_minor is null or p_transaction_cost_minor < 0
     or p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Invalid verified purchase payload.';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception 'A verified purchase must include at least one ticket category.';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_items) as item(value)
    where jsonb_typeof(item.value) is distinct from 'object'
       or coalesce(item.value ->> 'ticket_type_id', '') = ''
       or coalesce(item.value ->> 'quantity', '') !~ '^[0-9]+$'
  ) then
    raise exception 'Each purchase item must contain a ticket type and positive quantity.';
  end if;
  if exists (
    select item.value ->> 'ticket_type_id'
    from jsonb_array_elements(p_items) as item(value)
    group by item.value ->> 'ticket_type_id'
    having count(*) > 1
  ) then
    raise exception 'A purchase may include each ticket category only once.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_provider || ':' || p_provider_transaction_id, 0));
  select o.id into v_existing
  from public.orders o
  where o.payment_provider = p_provider
    and o.provider_transaction_id = p_provider_transaction_id;
  if v_existing is not null then
    return jsonb_build_object('order_id', v_existing, 'already_processed', true);
  end if;

  select * into v_event from public.events
  where id = p_event_id and status = 'published' and published
  for update;
  if not found or v_event.organiser_id is null then
    raise exception 'Published organiser event not found.';
  end if;
  if length(trim(coalesce(p_buyer_email, ''))) < 5
     or length(trim(coalesce(p_buyer_phone, ''))) < 5 then
    raise exception 'Valid customer contact details are required.';
  end if;
  if jsonb_array_length(p_items) > 30 then
    raise exception 'A purchase can contain at most 30 ticket categories.';
  end if;

  for v_item in
    select value from jsonb_array_elements(p_items)
    order by value ->> 'ticket_type_id'
  loop
    v_quantity := (v_item ->> 'quantity')::integer;
    select * into v_ticket_type
    from public.ticket_types
    where id = (v_item ->> 'ticket_type_id')::uuid
      and event_id = p_event_id and active and sales_open
    for update;
    if not found or v_quantity is null or v_quantity < 1
       or v_ticket_type.sold_quantity + v_ticket_type.reserved_quantity + v_quantity > v_ticket_type.total_quantity then
      raise exception 'Ticket inventory is unavailable or insufficient.';
    end if;
    v_total := v_total + v_ticket_type.price_kes * v_quantity;
  end loop;

  if v_total <= 0 then
    raise exception 'Zero-value purchases are not supported by the payment adapter.';
  end if;
  v_total_minor := round(v_total * 100)::bigint;
  select coalesce(
    (select r.basis_points from public.gr_commission_rules r
     where r.event_id = p_event_id and r.active
     order by r.created_at desc limit 1),
    c.commission_basis_points
  ) into v_commission_bps
  from public.platform_financial_config c where c.id = 1;
  v_commission_minor := round(v_total_minor * v_commission_bps / 10000.0)::bigint;
  if p_transaction_cost_minor + v_commission_minor > v_total_minor then
    raise exception 'Transaction costs and commission exceed the purchase amount.';
  end if;

  insert into public.orders (
    buyer_name, buyer_email, buyer_phone, total_amount_kes,
    payment_status, payment_provider, provider_reference,
    provider_transaction_id, paid_at
  ) values (
    nullif(trim(coalesce(p_buyer_name, '')), ''), trim(p_buyer_email), trim(p_buyer_phone),
    v_total, 'paid', trim(p_provider), trim(p_provider_transaction_id),
    trim(p_provider_transaction_id), now()
  ) returning id into v_order;

  for v_item in
    select value from jsonb_array_elements(p_items)
    order by value ->> 'ticket_type_id'
  loop
    v_quantity := (v_item ->> 'quantity')::integer;
    select * into v_ticket_type from public.ticket_types
    where id = (v_item ->> 'ticket_type_id')::uuid and event_id = p_event_id
    for update;
    insert into public.order_items (
      order_id, ticket_type_id, quantity, unit_price_kes, line_total_kes
    ) values (
      v_order, v_ticket_type.id, v_quantity,
      v_ticket_type.price_kes, v_ticket_type.price_kes * v_quantity
    ) returning id into v_order_item;
    update public.ticket_types set sold_quantity = sold_quantity + v_quantity
    where id = v_ticket_type.id;

    for v_quantity in 1..(v_item ->> 'quantity')::integer loop
      v_token := encode(gen_random_bytes(32), 'hex');
      insert into public.tickets (
        order_id, order_item_id, ticket_type_id,
        buyer_email_normalized, qr_token_hash
      ) values (
        v_order, v_order_item, v_ticket_type.id,
        lower(trim(p_buyer_email)), encode(digest(v_token, 'sha256'), 'hex')
      ) returning id into v_ticket;
      v_tickets := v_tickets || jsonb_build_array(
        jsonb_build_object('ticket_id', v_ticket, 'qr_token', v_token)
      );
    end loop;
  end loop;

  insert into public.organiser_ledger (
    organiser_id, event_id, order_id, entry_type, amount_minor, description,
    reference, idempotency_key
  ) values
    (v_event.organiser_id, p_event_id, v_order, 'gross_collection', v_total_minor,
      'Verified ticket collection', p_provider_transaction_id, p_provider_transaction_id || ':gross'),
    (v_event.organiser_id, p_event_id, v_order, 'commission', -v_commission_minor,
      'Platform commission', p_provider_transaction_id, p_provider_transaction_id || ':commission'),
    (v_event.organiser_id, p_event_id, v_order, 'transaction_cost', -p_transaction_cost_minor,
      'Verified payment transaction cost', p_provider_transaction_id, p_provider_transaction_id || ':cost'),
    (v_event.organiser_id, p_event_id, v_order, 'organiser_share',
      v_total_minor - v_commission_minor - p_transaction_cost_minor,
      'Organiser share from verified ticket collection', p_provider_transaction_id,
      p_provider_transaction_id || ':organiser');

  insert into public.customer_notifications (
    customer_email_normalized, title, body
  ) values (
    lower(trim(p_buyer_email)), 'Ticket purchase confirmed',
    'Your ticket purchase was confirmed. Use the secure ticket delivery email for entry.'
  );
  return jsonb_build_object(
    'order_id', v_order, 'already_processed', false, 'tickets', v_tickets
  );
end;
$$;

create or replace function public.record_verified_organiser_payout(
  p_payout_id uuid,
  p_provider_reference text,
  p_idempotency_key text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_payout public.organiser_payouts%rowtype;
begin
  if not exists (
    select 1 from public.platform_financial_config c
    where c.id = 1 and c.payout_provider_enabled
  ) then
    raise exception 'Payout settlement is disabled until a provider is configured and verified.';
  end if;
  if length(trim(coalesce(p_provider_reference, ''))) < 3
     or length(trim(coalesce(p_idempotency_key, ''))) < 8 then
    raise exception 'A provider reference and idempotency key are required.';
  end if;
  select * into v_payout from public.organiser_payouts
  where id = p_payout_id for update;
  if not found or v_payout.status <> 'verified' then
    raise exception 'Only an approved payout can be settled.';
  end if;
  if exists (
    select 1 from public.organiser_ledger l
    where l.payout_id = p_payout_id and l.entry_type = 'payout_paid'
  ) then
    return;
  end if;
  update public.organiser_payouts
  set status = 'paid', provider_reference = trim(p_provider_reference),
      paid_at = now(), idempotency_key = trim(p_idempotency_key)
  where id = p_payout_id;
  insert into public.organiser_ledger (
    organiser_id, event_id, payout_id, entry_type, amount_minor, description,
    reference, idempotency_key
  ) values (
    v_payout.organiser_id, v_payout.event_id, p_payout_id, 'payout_paid',
    -v_payout.amount_minor, 'Provider-confirmed payout settlement',
    trim(p_provider_reference), trim(p_idempotency_key)
  );
end;
$$;

revoke all on function public.gr_create_event(text, text, text, timestamptz, uuid) from public, anon;
revoke all on function public.gr_change_event_status(uuid, text, text, text) from public, anon;
revoke all on function public.gr_review_event_proposal(uuid, text, text, text) from public, anon;
revoke all on function public.gr_edit_event_proposal(uuid, text, text, text, timestamptz, text) from public, anon;
revoke all on function public.gr_review_organiser_event_proposal(uuid, text, text, text) from public, anon;
revoke all on function public.submit_organiser_event(text, text, text, text, timestamptz, timestamptz, text, jsonb) from public, anon;
revoke all on function public.upsert_organiser_ticket(uuid, uuid, text, bigint, integer) from public, anon;
revoke all on function public.publish_organiser_event(uuid) from public, anon;
revoke all on function public.remove_organiser_ticket(uuid, text, text) from public, anon;
revoke all on function public.request_organiser_payout(uuid, bigint, text) from public, anon;
revoke all on function public.gr_review_payout(uuid, text, text) from public, anon;
revoke all on function public.redeem_organiser_ticket(uuid, text, uuid) from public, anon;
revoke all on function public.remove_checkin_official(uuid, text, text) from public, anon;
revoke all on function public.activate_organiser_after_password_setup() from public, anon;
revoke all on function public.organiser_mark_notification_read(uuid) from public, anon;
revoke all on function public.gr_mark_notification_read(uuid) from public, anon;
revoke all on function public.gr_customer_purchase_history(uuid) from public, anon;
revoke all on function public.gr_commission_summary(timestamptz, timestamptz) from public, anon;
revoke all on function public.gr_start_reconciliation(timestamptz, timestamptz) from public, anon;
revoke all on function public.record_confirmed_organiser_purchase(uuid, text, text, text, text, text, jsonb, bigint) from public, anon, authenticated;
revoke all on function public.record_verified_organiser_payout(uuid, text, text) from public, anon, authenticated;

grant execute on function public.gr_create_event(text, text, text, timestamptz, uuid) to authenticated;
grant execute on function public.gr_change_event_status(uuid, text, text, text) to authenticated;
grant execute on function public.gr_review_event_proposal(uuid, text, text, text) to authenticated;
grant execute on function public.gr_edit_event_proposal(uuid, text, text, text, timestamptz, text) to authenticated;
grant execute on function public.gr_review_organiser_event_proposal(uuid, text, text, text) to authenticated;
grant execute on function public.submit_organiser_event(text, text, text, text, timestamptz, timestamptz, text, jsonb) to authenticated;
grant execute on function public.upsert_organiser_ticket(uuid, uuid, text, bigint, integer) to authenticated;
grant execute on function public.publish_organiser_event(uuid) to authenticated;
grant execute on function public.remove_organiser_ticket(uuid, text, text) to authenticated;
grant execute on function public.request_organiser_payout(uuid, bigint, text) to authenticated;
grant execute on function public.gr_review_payout(uuid, text, text) to authenticated;
grant execute on function public.redeem_organiser_ticket(uuid, text, uuid) to authenticated;
grant execute on function public.remove_checkin_official(uuid, text, text) to authenticated;
grant execute on function public.activate_organiser_after_password_setup() to authenticated;
grant execute on function public.organiser_mark_notification_read(uuid) to authenticated;
grant execute on function public.gr_mark_notification_read(uuid) to authenticated;
grant execute on function public.gr_customer_purchase_history(uuid) to authenticated;
grant execute on function public.gr_commission_summary(timestamptz, timestamptz) to authenticated;
grant execute on function public.gr_start_reconciliation(timestamptz, timestamptz) to authenticated;
grant execute on function public.record_confirmed_organiser_purchase(uuid, text, text, text, text, text, jsonb, bigint) to service_role;
grant execute on function public.record_verified_organiser_payout(uuid, text, text) to service_role;
