# GoldenReward

A Next.js + TypeScript event platform with a customer homepage, integrated administrator and organiser portals, and a restricted ticket check-in portal. All portals share the customer commerce tables; the integration does not create a second orders, events, or tickets source of truth.

## Included

- Responsive black-and-gold homepage with a timed six-image hero carousel and an event-organiser advert.
- Homepage shortcut navigation for Events, My Tickets, and Contact; the header is logo-only. My Tickets and Contact include gold return links to Events.
- Event search and published-event listing from Supabase. With no database configured, the page displays an honest empty state.
- Individual event page with selectable ticket categories. The selected category expands; quantity is bounded by server-published available inventory.
- Checkout holding page. No gateway has been selected, so it will not accept payment or issue tickets.
- My Tickets entry UI. Eligibility endpoint checks for a server-recorded `paid` order. Account activation intentionally remains disabled until the verified-purchase Supabase Auth flow is completed.
- Contact details supplied by the owner: `goldenreword000@gmail.com`, `+254 702 975 065`, and WhatsApp `+254702975065`.
- Supabase schema with row-level security starter policies and no seeded/demo events.
- Administrator portal at `/admin`, organiser application and portal at `/organiser/apply` and `/organiser`, and check-in portal at `/scan`.
- Compatibility views and protected workflow functions over the customer commerce tables, defined in `supabase/migrations/20261202000000_integrated_portals.sql`.
- Basic automated security-contract tests.

## Hero images and organiser advert

The homepage hero displays the six owner-provided images in upload order for eight seconds each. The photos share a reduced-height cover-sized area with a subtle gold tint. Gold shortcut icons appear below the photo and above the event search, which sits directly above Upcoming Events. The continuous event organiser and attendee advert is rendered only after the My Tickets access flow receives an explicit authenticated success response; it is not shown on the email/password access screen. Account activation and authentication are currently disabled, so the advert remains hidden until that server-side flow is configured. The advert uses the original concert background, includes clickable contact details, and accurately notes that checkout, payment processing, ticket issuance, and QR entry verification are not active yet. Visitors can pause or resume the advert; the image carousel pauses automatically when reduced motion is enabled.

The images are stored in `public/images/hero-event-1.png` through `public/images/hero-event-6.png`.

## Requirements

- Node.js 20.9 or newer (Node 22 recommended).
- A Supabase project for live event data.
- For check-in official invitations, the Supabase CLI and a configured Edge Functions runtime.

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Configure Supabase

1. Create a Supabase project and configure Auth email/OTP delivery and the allowed redirect URLs for the deployed app.
2. Back up the project database, then apply `supabase/schema.sql`.
3. Apply `supabase/migrations/20261202000000_integrated_portals.sql` after the base schema. Test the migration against a staging project first; it changes customer commerce column types and adds portal policies, views, and RPCs. It has not been applied to the live Supabase project as part of this repository work.
4. Add the project URL, anon key, server-only service-role key, and site URL to `.env.local`. **Never expose or commit the service-role key.**
5. Create a verified Supabase Auth user for the initial administrator, then provision that user as `super_admin` through a trusted database-owner workflow. The admin portal does not allow users to grant themselves administrator access.
6. Deploy `supabase/functions/invite-checkin-official` and set its `SITE_URL` allowlist, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` secrets in Supabase. `SITE_URL` may be a comma-separated list of allowed site origins.
7. Add event records and ticket categories through the approved portal workflows. No event records are included by default.

Example environment file:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVER_ONLY_SERVICE_ROLE_KEY
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

`NEXT_PUBLIC_SITE_URL` must be set to the deployed app origin for organiser password setup links. Configure Edge Function secrets separately in Supabase; do not put those secrets in browser-visible variables.

The migration intentionally leaves payment and payout provider integrations disabled. The service-role-only purchase RPC is gated off by default; do not enable it until a real provider, signed webhook verification, idempotency, and ticket-delivery flow have been implemented and tested.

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

This integration is not a production-ready payment and ticketing backend. The owner has intentionally deferred choosing a payment gateway. Therefore:

- Checkout is disabled and always returns HTTP 503.
- There is no payment simulator that can create a paid order.
- No customer checkout or purchase endpoint creates tickets in this version. The migration's purchase and payout RPCs are service-role-only and disabled by default.
- Check-in validates server-side ticket-token hashes, but there are no live customer tickets until a payment provider and issuance flow are configured.
- My Tickets checks the database for an existing paid order, but account activation, email verification, sign-in, ticket wallet rendering, password recovery and notification inbox are deliberately not activated yet.
- The customer eligibility endpoint needs production rate limiting and abuse monitoring before public deployment.
- The supplied screenshot's logo and hero art were cropped from the uploaded reference image. Replace these with the original high-resolution brand assets if available.
- The Content Security Policy is a starter policy; review and tighten it against deployed assets and Supabase configuration before production.
- Add transactional inventory reservation, payment webhook signature verification, idempotency, refund handling, ticket issuance and secure QR validation after a payment gateway is selected.
- Validate the migration on staging and have an independent security review of the deployed system before accepting real customer payments.

## Security notes

- No payment secrets or real credentials are included.
- `SUPABASE_SERVICE_ROLE_KEY` must remain server-side and is used only for customer-facing server operations.
- Client requests cannot mark orders paid or issue tickets.
- Database row-level security is enabled in the supplied schema.
- The SQL schema intentionally does not provide browser insert/update rights for orders or ticket issuance.
