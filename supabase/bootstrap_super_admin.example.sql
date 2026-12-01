-- Owner-only first Super Admin bootstrap.
-- Replace both placeholders and run once in the Supabase SQL Editor after applying the reviewed migrations.
-- Do not run this through an application endpoint or commit replaced values.
do $$
declare
  bootstrap_email text := lower(trim('REPLACE_WITH_OWNER_EMAIL'));
  bootstrap_name text := trim('REPLACE_WITH_OWNER_FULL_NAME');
  bootstrap_user uuid;
begin
  if bootstrap_email = 'replace_with_owner_email'
    or bootstrap_name = 'REPLACE_WITH_OWNER_FULL_NAME' then
    raise exception 'Replace both bootstrap placeholders before running this script';
  end if;

  if exists (select 1 from public.admin_profiles where role = 'super_admin' and is_active) then
    raise exception 'An active Super Admin already exists';
  end if;

  select id into bootstrap_user
  from auth.users
  where lower(email) = bootstrap_email and email_confirmed_at is not null;
  if bootstrap_user is null then
    raise exception 'Create and confirm the owner Auth user before running this script';
  end if;

  insert into public.admin_profiles(user_id, full_name, role, is_active)
  values (bootstrap_user, bootstrap_name, 'super_admin', true);

  insert into public.gr_audit_logs(actor_user_id, action, entity_type, entity_id, reason, metadata)
  values (
    null,
    'admin.bootstrap',
    'admin',
    bootstrap_user::text,
    'Owner-controlled initial Super Admin bootstrap',
    jsonb_build_object('source', 'owner-controlled SQL editor')
  );
end
$$;
