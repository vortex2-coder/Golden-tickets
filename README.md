# GoldenReward Customer Portal

A Next.js + TypeScript GoldenReward customer portal with an integrated, permission-scoped Super Admin portal, based on the supplied black-and-gold homepage reference. It does **not** create an organiser portal or include demo events.

## Included

- Responsive black-and-gold homepage with a timed six-image hero carousel and an event-organiser advert.
- Homepage shortcut navigation for Events, My Tickets, and Contact; the header is logo-only. My Tickets and Contact include gold return links to Events.
- Event search and published-event listing from Supabase. With no database configured, the page displays an honest empty state.
- Individual event page with selectable ticket categories. The selected category expands; quantity is bounded by server-published available inventory.
- Checkout holding page. No gateway has been selected, so it will not accept payment or issue tickets.
- My Tickets entry UI. Eligibility endpoint checks for a server-recorded `paid` order. Account activation intentionally remains disabled until the verified-purchase Supabase Auth flow is completed.
- Contact details supplied by the owner: `goldenreword000@gmail.com`, `+254 702 975 065`, and WhatsApp `+254702975065`.
- Supabase schema with row-level security starter policies and no seeded/demo events.
- Integrated `/admin/login` and `/admin` routes with role-scoped navigation, event workflows, organiser controls, customer purchase history, financial review, notifications, administrator provisioning, and audited permission overrides.
- Two review-only Supabase migrations that extend canonical `events`, `orders`, `order_items`, `ticket_types`, and `tickets` instead of creating parallel business tables.
- Basic automated security-contract tests.

## Hero images and organiser advert

The homepage hero displays the six owner-provided images in upload order for eight seconds each. The photos share a reduced-height cover-sized area with a subtle gold tint. Gold shortcut icons appear below the photo and above the event search, which sits directly above Upcoming Events. The continuous event organiser and attendee advert is rendered only after the My Tickets access flow receives an explicit authenticated success response; it is not shown on the email/password access screen. Account activation and authentication are currently disabled, so the advert remains hidden until that server-side flow is configured. The advert uses the original concert background, includes clickable contact details, and accurately notes that checkout, payment processing, ticket issuance, and QR entry verification are not active yet. Visitors can pause or resume the advert; the image carousel pauses automatically when reduced motion is enabled.

The images are stored in `public/images/hero-event-1.png` through `public/images/hero-event-6.png`.

## Requirements

- Node.js 20.9 or newer (Node 22 recommended).
- A Supabase project for live event data.

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Configure Supabase

1. Create a Supabase project.
2. Open the SQL Editor and run `supabase/schema.sql`.
3. Add the project URL and anon key to `.env.local`.
4. Add the service-role key to `.env.local` for server-side published-event reads, purchase eligibility, and administrator invitations. **Never expose or commit this key.**
5. Add event records and ticket categories through a trusted admin workflow. No event records are included by default.

### Super Admin setup

The administrator portal uses the same Supabase project and public URL/anon key. Keep `SUPABASE_SERVICE_ROLE_KEY` server-side; it is used only by the invitation action and the existing server helper.

1. Run `supabase/schema.sql` in a development project first.
2. Review and test `supabase/migrations/20261201113000_superadmin_core.sql` and `supabase/migrations/20261201113100_superadmin_workflows.sql` against a disposable database before applying them anywhere shared. The migrations have **not** been applied by this integration.
3. Create and confirm the owner’s Auth user privately, then use the owner-controlled SQL editor to bootstrap the first Super Admin with `supabase/bootstrap_super_admin.example.sql` after replacing its placeholders. The app does not expose public Super Admin creation.
4. Configure the environment values in `.env.local` and open `/admin/login`. Do not add a real `.env` file to Git.

Event assignment, status changes, organiser suspension/deactivation, payout decisions, administrator invitations, and permission changes are guarded by database functions and audit writes. Payout settlement and live balance controls remain disabled until a trusted payment-provider verifier exists. Commission summaries use paid canonical orders; no commission rate is assumed or seeded.

Example environment file:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVER_ONLY_SERVICE_ROLE_KEY
```

## Tests

```bash
npm test
```

The included tests check important source-level security contracts (no public notification bell, no demo event seed, checkout fails closed, ticket eligibility requires a paid server-side order, service-role key stays out of client components, and database access policies are present).

Before running the full framework build:

```bash
npm run build
```

## Important implementation limits — do not launch as a live ticketing system yet

This is a tested customer-portal foundation, not a production-ready payment and ticketing backend. The owner has intentionally deferred choosing a payment gateway. Therefore:

- Checkout is disabled and always returns HTTP 503.
- There is no payment simulator that can create a paid order.
- No ticket or QR code is generated by this version.
- My Tickets checks the database for an existing paid order, but account activation, email verification, sign-in, ticket wallet rendering, password recovery and notification inbox are deliberately not activated yet.
- The customer eligibility endpoint needs production rate limiting and abuse monitoring before public deployment.
- The supplied screenshot's logo and hero art were cropped from the uploaded reference image. Replace these with the original high-resolution brand assets if available.
- The Content Security Policy is a starter policy; review and tighten it against deployed assets and Supabase configuration before production.
- Add transactional inventory reservation, payment webhook signature verification, idempotency, refund handling, ticket issuance and secure QR validation after a payment gateway is selected.
- Have an independent security review and test the actual deployed system before accepting real customer payments.

## Security notes

- No payment secrets or real credentials are included.
- `SUPABASE_SERVICE_ROLE_KEY` must remain server-side.
- Client requests cannot mark orders paid or issue tickets.
- Database row-level security is enabled in the supplied schema.
- The SQL schema intentionally does not provide browser insert/update rights for orders or ticket issuance.
