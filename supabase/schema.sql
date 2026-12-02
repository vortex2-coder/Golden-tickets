-- GoldenReward customer portal schema (Supabase PostgreSQL)
-- Run in Supabase SQL Editor after creating a new project.
-- No sample/demo events are inserted by this file.

create extension if not exists pgcrypto;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (length(trim(title)) between 2 and 180),
  description text,
  starts_at timestamptz not null,
  venue text not null,
  city text not null default '',
  poster_url text,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ticket_types (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete restrict,
  name text not null check (length(trim(name)) between 1 and 100),
  description text,
  price_kes integer not null check (price_kes >= 0),
  total_quantity integer not null check (total_quantity >= 0),
  reserved_quantity integer not null default 0 check (reserved_quantity >= 0),
  sold_quantity integer not null default 0 check (sold_quantity >= 0),
  sales_open boolean not null default false,
  created_at timestamptz not null default now(),
  check (reserved_quantity + sold_quantity <= total_quantity)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_reference text not null unique default ('GR-' || upper(substr(encode(gen_random_bytes(12), 'hex'), 1, 16))),
  buyer_email text not null,
  buyer_email_normalized text generated always as (lower(trim(buyer_email))) stored,
  buyer_phone text not null,
  currency text not null default 'KES' check (currency = 'KES'),
  total_amount_kes integer not null check (total_amount_kes >= 0),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed','cancelled','refunded')),
  payment_provider text,
  provider_reference text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists orders_buyer_email_paid_idx on public.orders (buyer_email_normalized, payment_status);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  ticket_type_id uuid not null references public.ticket_types(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unit_price_kes integer not null check (unit_price_kes >= 0),
  line_total_kes integer not null check (line_total_kes = quantity * unit_price_kes)
);

create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  order_item_id uuid not null references public.order_items(id) on delete restrict,
  ticket_type_id uuid not null references public.ticket_types(id) on delete restrict,
  buyer_email_normalized text not null,
  qr_token_hash text not null unique,
  ticket_status text not null default 'valid' check (ticket_status in ('valid','used','cancelled','refunded')),
  checked_in_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists tickets_buyer_email_idx on public.tickets (buyer_email_normalized, created_at desc);

create table if not exists public.customer_notifications (
  id uuid primary key default gen_random_uuid(),
  customer_email_normalized text not null,
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.events enable row level security;
alter table public.ticket_types enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.tickets enable row level security;
alter table public.customer_notifications enable row level security;

-- Public users can read only published event data and open ticket categories.
drop policy if exists "public can read published events" on public.events;
create policy "public can read published events" on public.events for select to anon, authenticated using (published = true);
drop policy if exists "public can read saleable ticket types" on public.ticket_types;
create policy "public can read saleable ticket types" on public.ticket_types for select to anon, authenticated using (
  sales_open = true and exists (select 1 from public.events e where e.id = event_id and e.published = true)
);

-- Orders and order items are intentionally inaccessible to browser roles.
revoke all on public.orders, public.order_items from anon, authenticated;

-- Customers can only read tickets and notifications whose normalized email matches
-- the email in their verified Supabase Auth JWT. Never expose QR token hashes.
drop policy if exists "customer reads own tickets" on public.tickets;
create policy "customer reads own tickets" on public.tickets for select to authenticated
using (buyer_email_normalized = lower(coalesce(auth.jwt() ->> 'email', '')));
drop policy if exists "customer reads own notifications" on public.customer_notifications;
create policy "customer reads own notifications" on public.customer_notifications for select to authenticated
using (customer_email_normalized = lower(coalesce(auth.jwt() ->> 'email', '')));
drop policy if exists "customer marks own notifications read" on public.customer_notifications;
create policy "customer marks own notifications read" on public.customer_notifications for update to authenticated
using (customer_email_normalized = lower(coalesce(auth.jwt() ->> 'email', '')))
with check (customer_email_normalized = lower(coalesce(auth.jwt() ->> 'email', '')));

create or replace view public.events_public with (security_invoker = true) as
select id, slug, title, description, starts_at, venue, city, poster_url, published
from public.events where published = true;

create or replace view public.ticket_types_public with (security_invoker = true) as
select tt.id, tt.event_id, tt.name, tt.description, tt.price_kes,
       greatest(tt.total_quantity - tt.reserved_quantity - tt.sold_quantity, 0) as available_quantity,
       tt.sales_open
from public.ticket_types tt
join public.events e on e.id = tt.event_id
where e.published = true and tt.sales_open = true;

grant select on public.events_public, public.ticket_types_public to anon, authenticated;
grant select on public.events, public.ticket_types to anon, authenticated;
revoke all on public.tickets from anon, authenticated;
grant select (id, order_id, order_item_id, ticket_type_id, ticket_status, checked_in_at, created_at)
  on public.tickets to authenticated;
grant select on public.customer_notifications to authenticated;

-- IMPORTANT:
-- 1. Keep SUPABASE_SERVICE_ROLE_KEY server-side only.
-- 2. Do not create paid orders or tickets from client requests.
-- 3. When a gateway is selected, implement transactional inventory reservation,
--    signed webhook verification, idempotency and server-side ticket creation.
-- 4. Before production, add a secure account-activation flow that checks a paid
--    order, verifies email ownership, then provisions Supabase Auth access.
-- 5. Do not expose qr_token_hash to the customer browser; return a short-lived
--    signed/opaque QR payload from a protected server endpoint instead.
