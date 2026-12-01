-- GoldenReward Super Admin workflows over canonical events, orders, ticket_types and tickets.
-- This migration deliberately does not create duplicate event, customer, sale, category or ticket tables.

create table if not exists public.gr_admin_permissions (
  permission_key text primary key,
  description text not null
);

create table if not exists public.gr_admin_role_permissions (
  role text not null,
  permission_key text not null references public.gr_admin_permissions(permission_key) on delete restrict,
  primary key (role, permission_key)
);

create table if not exists public.gr_admin_user_permissions (
  user_id uuid not null references auth.users(id) on delete cascade,
  permission_key text not null references public.gr_admin_permissions(permission_key) on delete restrict,
  granted boolean not null,
  granted_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (user_id, permission_key)
);

insert into public.gr_admin_permissions(permission_key, description) values
  ('events.create', 'Create event drafts'),
  ('events.assign', 'Assign events to organisers'),
  ('events.review', 'Review organiser event responses'),
  ('events.publish', 'Publish approved events'),
  ('events.suspend', 'Suspend or restore events'),
  ('events.cancel', 'Cancel events'),
  ('organisers.manage', 'Manage organiser accounts'),
  ('customers.read', 'Read customer and purchase history'),
  ('funds.read', 'Read financial information'),
  ('payouts.review', 'Review payout requests'),
  ('commissions.manage', 'Run commission reports and financial reconciliation'),
  ('admins.manage', 'Provision administrators and manage permissions'),
  ('settings.manage', 'Read platform settings'),
  ('audit.read', 'Read audit history')
on conflict (permission_key) do nothing;

insert into public.gr_admin_role_permissions(role, permission_key)
select 'super_admin', permission_key from public.gr_admin_permissions
on conflict do nothing;

insert into public.gr_admin_role_permissions(role, permission_key) values
  ('finance', 'funds.read'),
  ('finance', 'payouts.review'),
  ('finance', 'commissions.manage'),
  ('operations', 'events.create'),
  ('operations', 'events.assign'),
  ('operations', 'events.review'),
  ('operations', 'events.publish'),
  ('operations', 'events.suspend'),
  ('operations', 'events.cancel'),
  ('operations', 'organisers.manage'),
  ('support', 'customers.read'),
  ('support', 'audit.read')
on conflict do nothing;

create table if not exists public.gr_event_assignment_reviews (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete restrict,
  organiser_id uuid not null references public.gr_organisers(id) on delete restrict,
  decision text not null check (decision in ('pending', 'approved', 'declined')),
  response_reason text,
  reviewed_by uuid references auth.users(id) on delete restrict,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists gr_one_pending_assignment_per_event
  on public.gr_event_assignment_reviews(event_id) where decision = 'pending';

create table if not exists public.gr_event_status_history (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete restrict,
  previous_status text,
  new_status text not null,
  reason text not null,
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.gr_commission_rules (
  id uuid primary key default gen_random_uuid(),
  rate numeric(7, 5) not null check (rate >= 0 and rate <= 1),
  effective_from timestamptz not null,
  effective_to timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  check (effective_to is null or effective_to > effective_from)
);

create table if not exists public.gr_reconciliation_runs (
  id uuid primary key default gen_random_uuid(),
  period_start timestamptz not null,
  period_end timestamptz not null,
  status text not null check (status in ('running', 'completed', 'failed')),
  source_totals jsonb not null default '{}'::jsonb,
  ledger_totals jsonb not null default '{}'::jsonb,
  variance jsonb not null default '{}'::jsonb,
  started_by uuid not null references auth.users(id) on delete restrict,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  check (period_end > period_start)
);

create table if not exists public.gr_platform_settings (
  setting_key text primary key,
  setting_value jsonb not null,
  updated_by uuid not null references auth.users(id) on delete restrict,
  updated_at timestamptz not null default now()
);

-- Random keys avoid putting customer emails or guessable email hashes in history URLs.
create table if not exists public.gr_customer_keys (
  id uuid primary key default gen_random_uuid(),
  email_digest text not null unique check (email_digest ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);

create index if not exists gr_assignment_reviews_pending_idx
  on public.gr_event_assignment_reviews(created_at) where decision = 'pending';
create index if not exists gr_event_status_history_event_idx
  on public.gr_event_status_history(event_id, created_at desc);
create index if not exists gr_commission_rules_effective_idx
  on public.gr_commission_rules(effective_from desc);

alter table public.gr_admin_permissions enable row level security;
alter table public.gr_admin_role_permissions enable row level security;
alter table public.gr_admin_user_permissions enable row level security;
alter table public.gr_event_assignment_reviews enable row level security;
alter table public.gr_event_status_history enable row level security;
alter table public.gr_commission_rules enable row level security;
alter table public.gr_reconciliation_runs enable row level security;
alter table public.gr_platform_settings enable row level security;
alter table public.gr_customer_keys enable row level security;

revoke all on public.gr_admin_permissions, public.gr_admin_role_permissions,
  public.gr_admin_user_permissions, public.gr_event_assignment_reviews,
  public.gr_event_status_history, public.gr_commission_rules,
  public.gr_reconciliation_runs, public.gr_platform_settings, public.gr_customer_keys
  from anon, authenticated;

create or replace function public.gr_is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.admin_profiles profile
    where profile.user_id = auth.uid() and profile.is_active = true
  );
$$;

create or replace function public.gr_is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.admin_profiles profile
    where profile.user_id = auth.uid()
      and profile.is_active = true
      and profile.role = 'super_admin'
  );
$$;

create or replace function public.gr_has_permission(required_permission text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.admin_profiles profile
    where profile.user_id = auth.uid()
      and profile.is_active = true
      and (
        profile.role = 'super_admin'
        or coalesce(
          (
            select user_permission.granted
            from public.gr_admin_user_permissions user_permission
            where user_permission.user_id = profile.user_id
              and user_permission.permission_key = required_permission
          ),
          exists (
            select 1 from public.gr_admin_role_permissions role_permission
            where role_permission.role = profile.role
              and role_permission.permission_key = required_permission
          )
        )
      )
  );
$$;

create or replace function public.gr_write_audit(
  p_action text,
  p_entity_type text,
  p_entity_id text,
  p_reason text,
  p_outcome text default 'success',
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  audit_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  insert into public.gr_audit_logs(actor_user_id, action, entity_type, entity_id, reason, outcome, metadata)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, p_reason, p_outcome, coalesce(p_metadata, '{}'::jsonb))
  returning id into audit_id;
  return audit_id;
end;
$$;

create or replace function public.gr_notify(
  p_recipient uuid,
  p_title text,
  p_body text,
  p_path text,
  p_dedupe text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  notification_id uuid;
begin
  insert into public.gr_notifications(recipient_user_id, title, body, target_path, dedupe_key)
  values (p_recipient, p_title, p_body, p_path, p_dedupe)
  on conflict (dedupe_key) do update set dedupe_key = excluded.dedupe_key
  returning id into notification_id;
  return notification_id;
end;
$$;

create or replace function public.gr_provision_admin_profile(
  p_user uuid,
  p_full_name text,
  p_role text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  profile_id uuid;
begin
  if not public.gr_is_super_admin() then raise exception 'Only an active Super Admin can provision administrators'; end if;
  if p_role not in ('finance', 'operations', 'support') then raise exception 'Unsupported administrator role'; end if;
  if length(trim(coalesce(p_full_name, ''))) < 2 or length(trim(p_full_name)) > 120 then
    raise exception 'Administrator name must be between 2 and 120 characters';
  end if;

  insert into public.admin_profiles(user_id, full_name, role, is_active)
  values (p_user, trim(p_full_name), p_role, true)
  returning id into profile_id;

  perform public.gr_write_audit(
    'admin.invited', 'admin', p_user::text, 'Administrator invitation',
    'success', jsonb_build_object('role', p_role)
  );
  return profile_id;
end;
$$;

create or replace function public.gr_set_admin_permission(
  p_user uuid,
  p_permission text,
  p_decision text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  target_role text;
begin
  if not public.gr_is_super_admin() then raise exception 'Only an active Super Admin can change permissions'; end if;
  if p_decision not in ('grant', 'deny', 'inherit') then raise exception 'Invalid permission decision'; end if;
  if not exists (select 1 from public.gr_admin_permissions where permission_key = p_permission) then
    raise exception 'Permission does not exist';
  end if;
  select profile.role into target_role
  from public.admin_profiles profile
  where profile.user_id = p_user and profile.is_active = true
  for update;
  if not found then raise exception 'Active administrator account not found'; end if;
  if target_role = 'super_admin' then raise exception 'Super Admin permissions cannot be overridden'; end if;

  if p_decision = 'inherit' then
    delete from public.gr_admin_user_permissions
    where user_id = p_user and permission_key = p_permission;
  else
    insert into public.gr_admin_user_permissions(user_id, permission_key, granted, granted_by)
    values (p_user, p_permission, p_decision = 'grant', auth.uid())
    on conflict (user_id, permission_key) do update
      set granted = excluded.granted, granted_by = excluded.granted_by, created_at = now();
  end if;

  perform public.gr_write_audit(
    'admin.permission.changed', 'admin', p_user::text, 'Permission override updated',
    'success', jsonb_build_object('permission_key', p_permission, 'decision', p_decision)
  );
end;
$$;

create or replace function public.gr_create_event(
  p_title text,
  p_venue text,
  p_starts_at timestamptz,
  p_description text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  event_id uuid;
  event_slug text;
begin
  if not public.gr_has_permission('events.create') then raise exception 'Permission denied'; end if;
  if length(trim(coalesce(p_title, ''))) < 2 or length(trim(p_title)) > 180 then
    raise exception 'Event title must be between 2 and 180 characters';
  end if;
  if length(trim(coalesce(p_venue, ''))) < 1 or length(trim(p_venue)) > 200 then
    raise exception 'Event venue is required and must be 200 characters or fewer';
  end if;
  if p_starts_at is null then raise exception 'Event start time is required'; end if;
  if length(coalesce(p_description, '')) > 5000 then raise exception 'Event description is too long'; end if;

  event_slug := trim(both '-' from regexp_replace(lower(trim(p_title)), '[^a-z0-9]+', '-', 'g'));
  if event_slug = '' then event_slug := 'event'; end if;
  event_slug := event_slug || '-' || left(gen_random_uuid()::text, 8);

  insert into public.events(slug, title, description, starts_at, venue, status, published, created_by)
  values (event_slug, trim(p_title), nullif(trim(coalesce(p_description, '')), ''), p_starts_at, trim(p_venue), 'draft', false, auth.uid())
  returning id into event_id;

  perform public.gr_write_audit('event.created', 'event', event_id::text, 'Event draft created');
  return event_id;
end;
$$;

create or replace function public.gr_assign_event(
  p_event uuid,
  p_organiser uuid,
  p_confirm_event_title text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  event_row public.events%rowtype;
  organiser_row public.gr_organisers%rowtype;
  review_id uuid;
begin
  if not public.gr_has_permission('events.assign') then raise exception 'Permission denied'; end if;
  select * into event_row from public.events where id = p_event for update;
  if not found then raise exception 'Event not found'; end if;
  if lower(trim(event_row.title)) <> lower(trim(coalesce(p_confirm_event_title, ''))) then
    raise exception 'Event title confirmation does not match';
  end if;
  select * into organiser_row from public.gr_organisers
  where id = p_organiser and status = 'active';
  if not found then raise exception 'Active organiser not found'; end if;
  if event_row.status in ('cancelled', 'completed') then raise exception 'This event cannot be assigned'; end if;

  update public.events
  set organiser_id = p_organiser, status = 'pending_organiser', published = false, updated_at = now()
  where id = p_event;
  insert into public.gr_event_assignment_reviews(event_id, organiser_id, decision)
  values (p_event, p_organiser, 'pending')
  returning id into review_id;

  if organiser_row.auth_user_id is not null then
    perform public.gr_notify(
      organiser_row.auth_user_id,
      'Event assignment requires your review',
      'Please review the event assignment: ' || event_row.title,
      '/organiser/events/' || event_row.id,
      'event-assignment:' || review_id::text
    );
  end if;
  perform public.gr_write_audit(
    'event.assigned', 'event', event_row.id::text, 'Assigned to organiser',
    'success', jsonb_build_object('organiser_id', p_organiser, 'review_id', review_id)
  );
  return review_id;
end;
$$;

create or replace function public.gr_review_event_assignment(
  p_review uuid,
  p_decision text,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  review_row public.gr_event_assignment_reviews%rowtype;
  event_row public.events%rowtype;
  organiser_row public.gr_organisers%rowtype;
  is_assigned_organiser boolean;
begin
  if p_decision not in ('approved', 'declined') then raise exception 'Invalid decision'; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'A reason is required'; end if;

  select * into review_row from public.gr_event_assignment_reviews
  where id = p_review and decision = 'pending' for update;
  if not found then raise exception 'Pending assignment not found'; end if;
  select * into event_row from public.events where id = review_row.event_id for update;
  if event_row.status <> 'pending_organiser' or event_row.organiser_id <> review_row.organiser_id then
    raise exception 'Event assignment is no longer awaiting this organiser';
  end if;
  select * into organiser_row from public.gr_organisers where id = review_row.organiser_id;
  if not found then raise exception 'Assigned organiser not found'; end if;

  is_assigned_organiser := coalesce(organiser_row.auth_user_id = auth.uid(), false);
  if not (is_assigned_organiser or public.gr_has_permission('events.review')) then raise exception 'Permission denied'; end if;
  if is_assigned_organiser and organiser_row.status <> 'active' then raise exception 'Inactive organisers cannot review assignments'; end if;

  update public.gr_event_assignment_reviews
  set decision = p_decision, response_reason = trim(p_reason), reviewed_by = auth.uid(), reviewed_at = now()
  where id = p_review;
  update public.events
  set status = case when p_decision = 'approved' then 'approved' else 'draft' end,
      published = false, updated_at = now()
  where id = event_row.id;
  perform public.gr_write_audit('event.assignment.' || p_decision, 'event', event_row.id::text, trim(p_reason));

  if event_row.created_by is not null then
    perform public.gr_notify(
      event_row.created_by, 'Organiser responded to event assignment',
      event_row.title || ' was ' || p_decision || '. Reason: ' || trim(p_reason),
      '/admin/events', 'assignment-response:' || p_review::text
    );
  end if;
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
set search_path = pg_catalog, public
as $$
declare
  event_row public.events%rowtype;
  permission_name text;
  assigned_user uuid;
begin
  if p_new_status not in ('suspended', 'approved', 'published', 'cancelled') then
    raise exception 'Unsupported status transition';
  end if;
  permission_name := case
    when p_new_status = 'cancelled' then 'events.cancel'
    when p_new_status = 'published' then 'events.publish'
    else 'events.suspend'
  end;
  if not public.gr_has_permission(permission_name) then raise exception 'Permission denied'; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'A mandatory reason is required'; end if;

  select * into event_row from public.events where id = p_event for update;
  if not found then raise exception 'Event not found'; end if;
  if lower(trim(event_row.title)) <> lower(trim(coalesce(p_typed_title, ''))) then
    raise exception 'Typed event name does not match';
  end if;
  if event_row.status in ('cancelled', 'completed') then raise exception 'This event cannot be changed'; end if;
  if p_new_status = 'published' and event_row.status <> 'approved' then
    raise exception 'Only an approved event can be published';
  end if;
  if p_new_status = 'approved' and event_row.status <> 'suspended' then
    raise exception 'Only a suspended event can be restored to approved';
  end if;
  if p_new_status = 'suspended' and event_row.status = 'suspended' then
    raise exception 'Event is already suspended';
  end if;

  update public.events
  set status = p_new_status, published = (p_new_status = 'published'), updated_at = now()
  where id = p_event;
  insert into public.gr_event_status_history(event_id, previous_status, new_status, reason, actor_user_id)
  values (p_event, event_row.status, p_new_status, trim(p_reason), auth.uid());
  perform public.gr_write_audit('event.status.' || p_new_status, 'event', p_event::text, trim(p_reason));

  if event_row.organiser_id is not null then
    select auth_user_id into assigned_user from public.gr_organisers where id = event_row.organiser_id;
    if assigned_user is not null then
      perform public.gr_notify(
        assigned_user, 'Event status changed',
        event_row.title || ' is now ' || p_new_status || '. Reason: ' || trim(p_reason),
        '/organiser/events/' || event_row.id,
        'event-status:' || event_row.id::text || ':' || p_new_status
      );
    end if;
  end if;
end;
$$;

create or replace function public.gr_set_organiser_status(
  p_organiser uuid,
  p_status text,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  organiser_row public.gr_organisers%rowtype;
  event_row public.events%rowtype;
  assigned_user uuid;
begin
  if not public.gr_has_permission('organisers.manage') then raise exception 'Permission denied'; end if;
  if p_status not in ('active', 'suspended', 'inactive') then raise exception 'Unsupported organiser status'; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'A mandatory reason is required'; end if;
  select * into organiser_row from public.gr_organisers where id = p_organiser for update;
  if not found then raise exception 'Organiser not found'; end if;
  if organiser_row.status = p_status then raise exception 'Organiser already has this status'; end if;

  update public.gr_organisers
  set status = p_status, updated_at = now()
  where id = p_organiser;
  perform public.gr_write_audit(
    'organiser.status.' || p_status, 'organiser', p_organiser::text, trim(p_reason)
  );

  if p_status in ('suspended', 'inactive') then
    for event_row in
      select * from public.events
      where organiser_id = p_organiser and status in ('published', 'approved', 'pending_organiser')
      for update
    loop
      update public.events
      set status = 'suspended', published = false, updated_at = now()
      where id = event_row.id;
      insert into public.gr_event_status_history(event_id, previous_status, new_status, reason, actor_user_id)
      values (
        event_row.id, event_row.status, 'suspended',
        'Organiser ' || p_status || ': ' || trim(p_reason), auth.uid()
      );
      perform public.gr_write_audit(
        'event.status.suspended', 'event', event_row.id::text,
        'Organiser ' || p_status || ': ' || trim(p_reason)
      );
    end loop;
  end if;

  assigned_user := organiser_row.auth_user_id;
  if assigned_user is not null then
    perform public.gr_notify(
      assigned_user, 'Organiser account status changed',
      'Your organiser account is now ' || p_status || '. Reason: ' || trim(p_reason),
      '/organiser', 'organiser-status:' || p_organiser::text || ':' || p_status
    );
  end if;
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
set search_path = pg_catalog, public
as $$
declare
  payout_row public.gr_payout_requests%rowtype;
  organiser_user uuid;
begin
  if not public.gr_has_permission('payouts.review') then raise exception 'Permission denied'; end if;
  if p_decision not in ('approved', 'rejected', 'on_hold') then raise exception 'Invalid payout decision'; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'A reason is required'; end if;
  select * into payout_row from public.gr_payout_requests where id = p_payout for update;
  if not found or payout_row.status not in ('requested', 'on_hold') then
    raise exception 'Payout is not reviewable';
  end if;

  update public.gr_payout_requests
  set status = p_decision, decision_reason = trim(p_reason), reviewed_by = auth.uid(), reviewed_at = now()
  where id = p_payout;
  perform public.gr_write_audit('payout.' || p_decision, 'payout', p_payout::text, trim(p_reason));
  if payout_row.organiser_id is not null then
    select auth_user_id into organiser_user
    from public.gr_organisers where id = payout_row.organiser_id;
    if organiser_user is not null then
      perform public.gr_notify(
        organiser_user, 'Payout request reviewed',
        'Your payout request was ' || p_decision || '. Reason: ' || trim(p_reason),
        '/organiser/funds', 'payout-review:' || p_payout::text || ':' || p_decision
      );
    end if;
  end if;
end;
$$;

create or replace function public.gr_track_customer_key()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  insert into public.gr_customer_keys(email_digest)
  values (encode(digest(lower(trim(new.buyer_email_normalized)), 'sha256'), 'hex'))
  on conflict (email_digest) do nothing;
  return new;
end;
$$;

insert into public.gr_customer_keys(email_digest)
select distinct encode(digest(lower(trim(order_row.buyer_email_normalized)), 'sha256'), 'hex')
from public.orders order_row
on conflict (email_digest) do nothing;

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname = 'gr_track_customer_key_trigger'
      and tgrelid = 'public.orders'::regclass
      and not tgisinternal
  ) then
    execute 'create trigger gr_track_customer_key_trigger
      after insert or update of buyer_email on public.orders
      for each row execute function public.gr_track_customer_key()';
  end if;
end;
$$;

create or replace function public.gr_customer_purchase_history(p_customer uuid)
returns table(
  sale_id uuid,
  event_id uuid,
  event_title text,
  paid_amount numeric,
  currency text,
  payment_status text,
  payment_reference text,
  purchased_at timestamptz,
  ticket_id uuid,
  ticket_code text,
  ticket_status text,
  ticket_category text,
  quantity integer
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  customer_email_digest text;
begin
  if not public.gr_has_permission('customers.read') then raise exception 'Permission denied'; end if;
  select customer_key.email_digest into customer_email_digest
  from public.gr_customer_keys customer_key
  where customer_key.id = p_customer;
  if not found then raise exception 'Customer history key not found'; end if;

  return query
  select
    order_item.id,
    event_row.id,
    event_row.title,
    order_item.line_total_kes::numeric,
    order_row.currency,
    order_row.payment_status,
    order_row.provider_reference,
    order_row.created_at,
    (array_agg(ticket.id order by ticket.created_at) filter (where ticket.id is not null))[1],
    string_agg(left(replace(ticket.id::text, '-', ''), 12), ', ' order by ticket.created_at),
    string_agg(ticket.ticket_status, ', ' order by ticket.created_at),
    ticket_type.name,
    order_item.quantity
  from public.orders order_row
  join public.order_items order_item on order_item.order_id = order_row.id
  join public.ticket_types ticket_type on ticket_type.id = order_item.ticket_type_id
  join public.events event_row on event_row.id = ticket_type.event_id
  left join public.tickets ticket on ticket.order_item_id = order_item.id
  where encode(digest(lower(trim(order_row.buyer_email_normalized)), 'sha256'), 'hex') = customer_email_digest
  group by order_item.id, event_row.id, event_row.title, order_item.line_total_kes,
    order_row.currency, order_row.payment_status, order_row.provider_reference,
    order_row.created_at, ticket_type.name, order_item.quantity
  order by order_row.created_at desc;
end;
$$;

create or replace function public.gr_commission_summary(p_start timestamptz, p_end timestamptz)
returns table(
  event_id uuid,
  event_title text,
  confirmed_collections numeric,
  commission_rate numeric,
  commission_amount numeric,
  organiser_share numeric
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  if not public.gr_has_permission('funds.read') then raise exception 'Permission denied'; end if;
  if p_start is null or p_end is null or p_end <= p_start then raise exception 'Invalid reporting period'; end if;

  return query
  with sales as (
    select
      event_row.id as event_key,
      event_row.title as event_name,
      coalesce(order_row.paid_at, order_row.created_at) as settled_at,
      sum(order_item.line_total_kes)::numeric as gross
    from public.orders order_row
    join public.order_items order_item on order_item.order_id = order_row.id
    join public.ticket_types ticket_type on ticket_type.id = order_item.ticket_type_id
    join public.events event_row on event_row.id = ticket_type.event_id
    where order_row.payment_status = 'paid'
      and coalesce(order_row.paid_at, order_row.created_at) >= p_start
      and coalesce(order_row.paid_at, order_row.created_at) < p_end
    group by event_row.id, event_row.title, order_row.id, coalesce(order_row.paid_at, order_row.created_at)
  ), rated_sales as (
    select
      sale.event_key,
      sale.event_name,
      sale.gross,
      coalesce(rule.rate, 0)::numeric as rate
    from sales sale
    left join lateral (
      select commission_rule.rate
      from public.gr_commission_rules commission_rule
      where commission_rule.effective_from <= sale.settled_at
        and (commission_rule.effective_to is null or commission_rule.effective_to > sale.settled_at)
      order by commission_rule.effective_from desc
      limit 1
    ) rule on true
  )
  select
    rated_sales.event_key,
    rated_sales.event_name,
    sum(rated_sales.gross),
    case when sum(rated_sales.gross) = 0 then 0
      else sum(rated_sales.gross * rated_sales.rate) / sum(rated_sales.gross)
    end,
    round(sum(rated_sales.gross * rated_sales.rate), 2),
    sum(rated_sales.gross) - round(sum(rated_sales.gross * rated_sales.rate), 2)
  from rated_sales
  group by rated_sales.event_key, rated_sales.event_name
  order by rated_sales.event_name;
end;
$$;

create or replace function public.gr_financial_totals()
returns table(
  collection_total numeric,
  commission_total numeric,
  payout_count bigint
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  if not public.gr_has_permission('funds.read') then raise exception 'Permission denied'; end if;
  return query
  select
    coalesce(sum(ledger.amount) filter (where ledger.entry_type = 'collection'), 0),
    coalesce(sum(ledger.amount) filter (where ledger.entry_type = 'commission'), 0),
    (select count(*) from public.gr_payout_requests where status in ('requested', 'approved', 'on_hold'))
  from public.gr_financial_ledger ledger
  where ledger.entry_status = 'verified';
end;
$$;

create or replace function public.gr_paid_orders_count()
returns bigint
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  order_count bigint;
begin
  if not public.gr_has_permission('funds.read') then raise exception 'Permission denied'; end if;
  select count(*) into order_count from public.orders where payment_status = 'paid';
  return order_count;
end;
$$;

create or replace function public.gr_start_reconciliation(p_start timestamptz, p_end timestamptz)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  run_id uuid;
  paid_orders_total numeric(14, 2);
  ledger_total numeric(14, 2);
  variance_total numeric(14, 2);
begin
  if not public.gr_has_permission('commissions.manage') then raise exception 'Permission denied'; end if;
  if p_start is null or p_end is null or p_end <= p_start then raise exception 'Invalid reconciliation period'; end if;

  select coalesce(sum(order_row.total_amount_kes), 0) into paid_orders_total
  from public.orders order_row
  where order_row.payment_status = 'paid'
    and coalesce(order_row.paid_at, order_row.created_at) >= p_start
    and coalesce(order_row.paid_at, order_row.created_at) < p_end;
  select coalesce(sum(ledger.amount), 0) into ledger_total
  from public.gr_financial_ledger ledger
  where ledger.entry_type = 'collection'
    and ledger.entry_status = 'verified'
    and ledger.created_at >= p_start
    and ledger.created_at < p_end;
  variance_total := paid_orders_total - ledger_total;

  insert into public.gr_reconciliation_runs(
    period_start, period_end, status, source_totals, ledger_totals, variance, started_by, completed_at
  )
  values (
    p_start, p_end, 'completed',
    jsonb_build_object('paid_orders', paid_orders_total),
    jsonb_build_object('verified_collection_ledger', ledger_total),
    jsonb_build_object('collection_variance', variance_total),
    auth.uid(), now()
  )
  returning id into run_id;
  perform public.gr_write_audit(
    'financial.reconciliation.completed', 'reconciliation', run_id::text,
    'Reconciliation run completed', 'success',
    jsonb_build_object('paid_orders_total', paid_orders_total, 'ledger_total', ledger_total, 'variance', variance_total)
  );
  return run_id;
end;
$$;

create or replace view public.gr_customer_directory
with (security_invoker = true)
as
select
  customer_key.id::text as id,
  order_row.buyer_email_normalized as email,
  max(order_row.buyer_phone) as phone,
  min(order_row.created_at) as created_at
from public.orders order_row
join public.gr_customer_keys customer_key
  on customer_key.email_digest = encode(digest(lower(trim(order_row.buyer_email_normalized)), 'sha256'), 'hex')
group by customer_key.id, order_row.buyer_email_normalized;

-- Browser reads are limited to the active administrator's permissions and required columns.
create policy "admin profiles read self or super admin" on public.admin_profiles
  for select to authenticated
  using ((user_id = auth.uid() and public.gr_is_active_admin()) or public.gr_is_super_admin());
create policy "admin event read" on public.events
  for select to authenticated using (public.gr_is_active_admin());
create policy "organisers read by managers" on public.gr_organisers
  for select to authenticated using (public.gr_has_permission('organisers.manage'));
create policy "ledger read by finance" on public.gr_financial_ledger
  for select to authenticated using (public.gr_has_permission('funds.read'));
create policy "payout requests read by finance" on public.gr_payout_requests
  for select to authenticated using (public.gr_has_permission('funds.read') or public.gr_has_permission('payouts.review'));
create policy "notifications read by recipient" on public.gr_notifications
  for select to authenticated using (recipient_user_id = auth.uid() and public.gr_is_active_admin());
create policy "notifications mark read by recipient" on public.gr_notifications
  for update to authenticated using (recipient_user_id = auth.uid() and public.gr_is_active_admin() and read_at is null)
  with check (recipient_user_id = auth.uid() and public.gr_is_active_admin() and read_at is not null);
create policy "audit read by permitted administrators" on public.gr_audit_logs
  for select to authenticated using (public.gr_has_permission('audit.read'));
create policy "permission catalogue read by admins" on public.gr_admin_permissions
  for select to authenticated using (public.gr_is_active_admin());
create policy "role permissions read by admins" on public.gr_admin_role_permissions
  for select to authenticated using (public.gr_is_active_admin());
create policy "user permissions read by self or super admin" on public.gr_admin_user_permissions
  for select to authenticated using (user_id = auth.uid() or public.gr_is_super_admin());
create policy "assignment reviews read by reviewers" on public.gr_event_assignment_reviews
  for select to authenticated using (public.gr_has_permission('events.review'));
create policy "event status history read by reviewers" on public.gr_event_status_history
  for select to authenticated using (public.gr_has_permission('events.review') or public.gr_has_permission('audit.read'));
create policy "commission rules read by finance" on public.gr_commission_rules
  for select to authenticated using (public.gr_has_permission('funds.read'));
create policy "reconciliation runs read by finance" on public.gr_reconciliation_runs
  for select to authenticated using (public.gr_has_permission('funds.read'));
create policy "settings read by settings administrators" on public.gr_platform_settings
  for select to authenticated using (public.gr_has_permission('settings.manage'));
create policy "customer keys read by support" on public.gr_customer_keys
  for select to authenticated using (public.gr_has_permission('customers.read'));
create policy "support read existing orders" on public.orders
  for select to authenticated using (public.gr_has_permission('customers.read'));
create policy "support read existing order items" on public.order_items
  for select to authenticated using (public.gr_has_permission('customers.read'));
drop policy if exists "customer reads own tickets" on public.tickets;
create policy "customer reads own tickets" on public.tickets
  for select to authenticated
  using (buyer_email_normalized = lower(coalesce(auth.jwt() ->> 'email', '')));

grant select on public.admin_profiles, public.events, public.gr_organisers,
  public.gr_financial_ledger, public.gr_payout_requests, public.gr_notifications,
  public.gr_audit_logs, public.gr_admin_permissions, public.gr_admin_role_permissions,
  public.gr_admin_user_permissions, public.gr_event_assignment_reviews,
  public.gr_event_status_history, public.gr_commission_rules,
  public.gr_reconciliation_runs, public.gr_platform_settings
  to authenticated;
grant update (read_at) on public.gr_notifications to authenticated;
grant select on public.orders, public.order_items to authenticated;
grant select on public.gr_customer_directory to authenticated;
grant select on public.gr_customer_keys to authenticated;
revoke all on public.tickets from anon, authenticated;
grant select (id, order_id, order_item_id, ticket_type_id, buyer_email_normalized, ticket_status, checked_in_at, created_at)
  on public.tickets to authenticated;

-- SECURITY DEFINER internals are never callable directly by browser roles.
revoke all on function public.gr_write_audit(text, text, text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.gr_notify(uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.gr_track_customer_key() from public, anon, authenticated;
revoke all on function public.gr_is_active_admin() from public, anon, authenticated;
revoke all on function public.gr_is_super_admin() from public, anon, authenticated;
revoke all on function public.gr_has_permission(text) from public, anon, authenticated;
revoke all on function public.gr_provision_admin_profile(uuid, text, text) from public, anon, authenticated;
revoke all on function public.gr_set_admin_permission(uuid, text, text) from public, anon, authenticated;
revoke all on function public.gr_create_event(text, text, timestamptz, text) from public, anon, authenticated;
revoke all on function public.gr_assign_event(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.gr_review_event_assignment(uuid, text, text) from public, anon, authenticated;
revoke all on function public.gr_change_event_status(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.gr_set_organiser_status(uuid, text, text) from public, anon, authenticated;
revoke all on function public.gr_review_payout(uuid, text, text) from public, anon, authenticated;
revoke all on function public.gr_customer_purchase_history(uuid) from public, anon, authenticated;
revoke all on function public.gr_commission_summary(timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.gr_financial_totals() from public, anon, authenticated;
revoke all on function public.gr_paid_orders_count() from public, anon, authenticated;
revoke all on function public.gr_start_reconciliation(timestamptz, timestamptz) from public, anon, authenticated;

grant execute on function public.gr_is_active_admin() to authenticated;
grant execute on function public.gr_is_super_admin() to authenticated;
grant execute on function public.gr_has_permission(text) to authenticated;
grant execute on function public.gr_provision_admin_profile(uuid, text, text) to authenticated;
grant execute on function public.gr_set_admin_permission(uuid, text, text) to authenticated;
grant execute on function public.gr_create_event(text, text, timestamptz, text) to authenticated;
grant execute on function public.gr_assign_event(uuid, uuid, text) to authenticated;
grant execute on function public.gr_review_event_assignment(uuid, text, text) to authenticated;
grant execute on function public.gr_change_event_status(uuid, text, text, text) to authenticated;
grant execute on function public.gr_set_organiser_status(uuid, text, text) to authenticated;
grant execute on function public.gr_review_payout(uuid, text, text) to authenticated;
grant execute on function public.gr_customer_purchase_history(uuid) to authenticated;
grant execute on function public.gr_commission_summary(timestamptz, timestamptz) to authenticated;
grant execute on function public.gr_financial_totals() to authenticated;
grant execute on function public.gr_paid_orders_count() to authenticated;
grant execute on function public.gr_start_reconciliation(timestamptz, timestamptz) to authenticated;
