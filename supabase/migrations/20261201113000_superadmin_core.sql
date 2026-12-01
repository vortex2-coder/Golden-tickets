-- GoldenReward Super Admin core, adapted to the existing customer schema.
-- Do not apply to production until the target Supabase database has been backed up and reviewed.

create extension if not exists pgcrypto;

create table if not exists public.admin_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete restrict,
  full_name text not null check (length(trim(full_name)) between 2 and 120),
  role text not null check (role in ('super_admin', 'finance', 'operations', 'support')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.gr_organisers (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid references auth.users(id) on delete set null,
  full_name text not null,
  email text not null,
  phone text,
  status text not null default 'active' check (status in ('active', 'suspended', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.events add column if not exists status text;
update public.events
set status = case when published then 'published' else 'draft' end
where status is null;
alter table public.events alter column status set default 'draft';
alter table public.events alter column status set not null;
alter table public.events add column if not exists organiser_id uuid references public.gr_organisers(id) on delete restrict;
alter table public.events add column if not exists created_by uuid references auth.users(id) on delete set null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.events'::regclass and conname = 'events_admin_status_check'
  ) then
    alter table public.events add constraint events_admin_status_check
      check (status in ('draft', 'pending_organiser', 'approved', 'published', 'suspended', 'cancelled', 'completed'));
  end if;
end
$$;

create index if not exists events_admin_status_idx on public.events(status);
create index if not exists events_admin_created_idx on public.events(created_at desc);

create table if not exists public.gr_financial_ledger (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events(id) on delete restrict,
  order_id uuid references public.orders(id) on delete restrict,
  entry_type text not null check (entry_type in ('collection', 'commission', 'organiser_share', 'payout', 'refund', 'adjustment')),
  amount numeric(14, 2) not null check (amount >= 0),
  currency text not null default 'KES' check (currency = 'KES'),
  entry_status text not null default 'pending' check (entry_status in ('pending', 'verified', 'reversed')),
  idempotency_key text unique,
  provider_reference text,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.gr_payout_requests (
  id uuid primary key default gen_random_uuid(),
  organiser_id uuid references public.gr_organisers(id) on delete restrict,
  event_id uuid references public.events(id) on delete restrict,
  amount numeric(14, 2) not null check (amount > 0),
  currency text not null default 'KES' check (currency = 'KES'),
  status text not null default 'requested'
    check (status in ('requested', 'approved', 'on_hold', 'rejected', 'processing', 'successful', 'failed')),
  destination_masked text,
  reason text,
  decision_reason text,
  reviewed_by uuid references auth.users(id) on delete restrict,
  reviewed_at timestamptz,
  provider_reference text,
  settled_at timestamptz,
  settlement_verified_by uuid references auth.users(id) on delete restrict,
  idempotency_key text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.gr_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null,
  target_path text,
  read_at timestamptz,
  dedupe_key text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.gr_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  reason text,
  outcome text not null default 'success',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists gr_organisers_status_idx on public.gr_organisers(status);
create index if not exists gr_ledger_status_type_idx on public.gr_financial_ledger(entry_status, entry_type);
create index if not exists gr_payout_status_idx on public.gr_payout_requests(status);
create index if not exists gr_notifications_recipient_idx on public.gr_notifications(recipient_user_id, created_at desc);
create index if not exists gr_audit_created_idx on public.gr_audit_logs(created_at desc);

alter table public.admin_profiles enable row level security;
alter table public.gr_organisers enable row level security;
alter table public.gr_financial_ledger enable row level security;
alter table public.gr_payout_requests enable row level security;
alter table public.gr_notifications enable row level security;
alter table public.gr_audit_logs enable row level security;

-- New admin data has no browser-role privileges by default; the workflow migration grants scoped reads.
revoke all on public.admin_profiles, public.gr_organisers, public.gr_financial_ledger,
  public.gr_payout_requests, public.gr_notifications, public.gr_audit_logs
  from anon, authenticated;
revoke insert, update, delete on public.events from anon, authenticated;
