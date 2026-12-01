# GoldenReward Super Admin integration

The Super Admin routes are integrated into the existing Next.js application under `app/admin`. The customer homepage, root layout, dependency configuration, and global styles remain the owning project’s versions; the administrator styles are scoped to `.admin-portal`.

## Routes

The Super Admin main navigation has seven entries: Dashboard, Events, Organisers, Customers, Funds, Admin Managers, and Settings. Notifications are reached from the bell in the administrator header. Internal workflow routes do not add main-navigation entries:

- `/admin/events/workflows`
- `/admin/funds/operations`
- `/admin/customers/[id]/history`
- `/admin/admin-managers/permissions`
- `/admin/notifications`

`middleware.ts` refreshes the Supabase session and checks permissions for protected route groups. The route and database checks are complementary: browser access is constrained by RLS, while state-changing workflows use permission-checked RPCs.

## Existing database mapping

The integration uses the canonical `public.events`, `public.orders`, `public.order_items`, `public.ticket_types`, and `public.tickets` tables. It does not create parallel `gr_events`, `gr_customers`, `gr_ticket_sales`, `gr_event_ticket_categories`, or `gr_tickets` tables. Customer directory rows are derived from normalized order email addresses. A separate opaque random UUID key maps to a one-way email digest; the URL does not expose a customer email or a guessable email hash. Ticket history never returns the QR token hash.

Admin-only tables hold administrator profiles and permissions, organiser records (the existing schema has no organiser table), financial ledger records, payout requests, notification inbox entries, audit history, event workflow history, commission rules, and reconciliation summaries. Migrations add lifecycle status and organiser ownership to canonical events without replacing public-event fields.

## Database setup

1. Apply `supabase/schema.sql` to a disposable development project.
2. Review and test `supabase/migrations/20261201113000_superadmin_core.sql` and `supabase/migrations/20261201113100_superadmin_workflows.sql` against that project.
3. Use a confirmed Auth user and the owner-only `supabase/bootstrap_super_admin.example.sql` template to create the first Super Admin. Replace its placeholders locally; never commit populated values.
4. Test separately with Super Admin, Finance, Operations, Support, Organiser, and Customer identities. Verify direct REST calls as well as UI actions.
5. Do not apply to a shared or production database without a backup and explicit migration approval.

No migration has been applied by this integration. The current workspace has no configured Supabase credentials, so database execution, RLS behavior against a real project, and Auth invitations remain unverified.

## Security and operational boundaries

- Admin role and explicit permission checks run in PostgreSQL. Permission writes and provisioning are audited in the same database transaction as their state changes.
- Event create, assign, organiser response, publish/suspend/cancel, organiser status, payout review, customer history, commission reporting, and reconciliation are guarded server/database operations. Event and financial table writes are not exposed directly to browser roles.
- Internal audit/notification helper RPCs are not executable by browser roles. Notifications are recipient-scoped; browser updates may only set `read_at`.
- The existing service-role helper is server-only and is used for Auth invitations and the customer portal’s existing server operations. Never expose the service-role key to client code.
- The legacy source’s payout-settlement action was removed. Payout approval does not mean payment was sent. No settlement function, UI control, fake provider reference, or live wallet balance is enabled until a trusted provider verifier exists.
- Commission summaries use paid canonical order items and effective-dated rules. No default commission rate or financial ledger entry is invented. Commission rule administration/maker-checker approval is not implemented.
- Event deactivation is a soft status change. Related published/approved/pending events are unpublished and suspended with their own history and audit entries; they are not deleted.
- The supplied source has no organiser portal, so assignment-response RPCs support an assigned organiser’s authenticated identity but no organiser UI is added.
- Admin notification email delivery, MFA enforcement, scheduled suspension expiry, pagination for all large datasets, and external provider reconciliation remain production follow-up work.

## Local checks

From the project root:

```powershell
npm install
npm test
npm run lint
npx tsc --noEmit
npm run build
```

The admin login route is `/admin/login`. Without configured Supabase environment variables, protected admin routes redirect to the setup message; no local administrator account is fabricated.
