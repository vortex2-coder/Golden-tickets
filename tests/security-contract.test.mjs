import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..');
const file = async (path) => readFile(resolve(root, path), 'utf8');

test('header navigation is replaced by homepage shortcut icons', async () => {
  const header = await file('components/Header.tsx');
  const home = await file('app/page.tsx');
  assert.doesNotMatch(header, /Bell|Notification bell/i);
  assert.doesNotMatch(header, /<nav|main-nav|My Tickets/);
  assert.match(home, /<nav className="home-page-shortcuts" aria-label="Page shortcuts">/);
  for (const href of ['/#events', '/my-tickets', '/contact']) {
    assert.ok(home.includes(`href="${href}"`));
  }
});

test('events is the primary landing navigation item', async () => {
  const header = await file('components/Header.tsx');
  const home = await file('app/page.tsx');
  assert.match(header, /href="\/#events"/);
  assert.doesNotMatch(header, /<span>Home<\/span>/);
  assert.doesNotMatch(home, /<Header\/>/);
  assert.match(home, /className="hero-brand"/);
  assert.match(home, /className="home-page-shortcuts"/);
  assert.doesNotMatch(home, /View All Events/);
  assert.ok(home.indexOf('className="hero"') < home.indexOf('className="home-page-shortcuts"'));
  const eventsSection = home.indexOf('className="events-section"');
  const search = home.indexOf('<EventSearch/>');
  const heading = home.indexOf('<div className="section-heading">');
  assert.ok(home.indexOf('className="home-page-shortcuts"') < eventsSection);
  assert.ok(eventsSection < search && search < heading);
});

test('homepage hero rotates ordered images at a consistent display size', async () => {
  const home = await file('app/page.tsx');
  const slideshow = await file('components/HeroImageSlideshow.tsx');
  const css = await file('app/globals.css');
  assert.match(home, /<HeroImageSlideshow\/>/);
  assert.match(slideshow, /const imageDuration = 8_000/);
  assert.match(slideshow, /backgroundImage: `url\("\$\{frames\[frameIndex\]\}"\)`/);
  assert.match(slideshow, /const zoomIn = \(frameIndex \+ roundIndex\) % 2 === 0/);
  assert.match(slideshow, /if \(nextFrameIndex === 0\) setRoundIndex/);
  assert.match(css, /background-size: cover/);
  assert.match(css, /rgba\(248, 189, 24, \.34\)/);
  assert.match(css, /height: clamp\(300px, 26vw, 360px\)/);
  assert.match(css, /hero-image-crossfade-in 1\.2s/);
  assert.match(css, /hero-image-crossfade-out 1\.2s/);
  assert.match(css, /hero-image-zoom-in 8s/);
  assert.match(css, /hero-image-zoom-out 8s/);
  const shortcutsStyles = css.match(/\.home-page-shortcuts\s*\{([^}]*)\}/)?.[1];
  assert.ok(shortcutsStyles);
  assert.doesNotMatch(shortcutsStyles, /border/);
  assert.match(shortcutsStyles, /linear-gradient\(110deg, #f5b900, #ffd43b\)/);
  for (let index = 1; index <= 6; index += 1) {
    assert.match(slideshow, new RegExp(`hero-event-${index}\\.png`));
  }
});

test('empty event messaging is only rendered when there are no published events', async () => {
  const home = await file('app/page.tsx');
  assert.match(home, /filtered\.length > 0 \?[\s\S]*: events\.length === 0 \? <div className="empty-events"/);
});

test('the My Tickets page hosts the continuous advert and preserves its contacts', async () => {
  const myTickets = await file('app/my-tickets/page.tsx');
  const access = await file('components/MyTicketsAccess.tsx');
  const advert = await file('components/EventAdvert.tsx');
  const css = await file('app/globals.css');
  const footer = await file('components/Footer.tsx');
  assert.doesNotMatch(myTickets, /EventAdvert/);
  assert.match(access, /response\.ok && result\.authenticated === true/);
  assert.match(access, /response\.ok && result\.authenticated === true\) \{\s*setStage\('authenticated'\)/);
  assert.match(access, /stage === 'authenticated' && <EventAdvert\/>/);
  assert.match(advert, /const \[adPosition, setAdPosition\]/);
  assert.match(advert, /FOR EVENT ORGANISERS/);
  assert.match(advert, /FOR EVENT ATTENDEES/);
  assert.match(advert, /Checkout is not connected to a payment provider/);
  assert.match(advert, /mailto:\$\{site\.email\}/);
  assert.match(advert, /tel:\$\{site\.phoneTel\}/);
  assert.match(advert, /site\.whatsapp/);
  assert.match(css, /url\('\/images\/hero-concert\.jpg'\)/);
  assert.match(css, /\.event-advert-scene/);
  assert.match(footer, /className="gold-button" href="\/contact">Get in Touch<\/Link>/);
  assert.doesNotMatch(footer, /Get in Touch <span/);
});

test('public contact details match the supplied platform contacts', async () => {
  const site = await file('lib/site.ts');
  assert.match(site, /goldenreword000@gmail\.com/);
  assert.match(site, /\+254702975065/);
  assert.match(site, /wa\.me\/254702975065/);
});

test('My Tickets and Contact pages have gold return links to Events', async () => {
  const myTickets = await file('app/my-tickets/page.tsx');
  const contact = await file('app/contact/page.tsx');
  const css = await file('app/globals.css');
  for (const page of [myTickets, contact]) {
    assert.match(page, /className="back-link page-return"/);
    assert.match(page, /<ArrowLeft size=\{18\}/);
    assert.match(page, /href="\/#events"/);
  }
  assert.match(css, /\.simple-page \.page-return\s*\{[^}]*border: 1px solid #f8bd18/s);
});

test('the initial source does not seed demo events', async () => {
  const schema = await file('supabase/schema.sql');
  assert.doesNotMatch(schema, /insert\s+into\s+public\.events/i);
  const home = await file('app/page.tsx');
  assert.match(home, /No events published yet/);
});

test('checkout endpoint fails closed until a real payment provider exists', async () => {
  const route = await file('app/api/checkout/route.ts');
  assert.match(route, /status:\s*503/);
  assert.match(route, /Do not accept fake payment confirmations/);
});

test('ticket eligibility is checked against server-recorded paid orders', async () => {
  const route = await file('app/api/tickets/access/route.ts');
  assert.match(route, /payment_status',\s*'paid'/);
  assert.match(route, /getSupabaseAdmin/);
  assert.match(route, /status:\s*404/);
});

test('service role key is only read in server helper', async () => {
  const helper = await file('lib/supabase-server.ts');
  assert.match(helper, /SUPABASE_SERVICE_ROLE_KEY/);
  const clientFiles = ['components/Header.tsx','components/EventSearch.tsx','components/TicketSelector.tsx','components/MyTicketsAccess.tsx'];
  for (const path of clientFiles) assert.doesNotMatch(await file(path), /SUPABASE_SERVICE_ROLE_KEY/);
});

test('database schema denies browser access to orders and ties ticket reads to verified auth email', async () => {
  const schema = await file('supabase/schema.sql');
  assert.match(schema, /revoke all on public\.orders, public\.order_items from anon, authenticated/i);
  assert.match(schema, /buyer_email_normalized = lower\(coalesce\(auth\.jwt\(\) ->> 'email'/);
});
