import Image from 'next/image';
import Link from 'next/link';
import { Suspense } from 'react';
import { CalendarDays, Mail, Ticket } from 'lucide-react';
import Footer from '@/components/Footer';
import EventSearch from '@/components/EventSearch';
import HeroImageSlideshow from '@/components/HeroImageSlideshow';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import type { PublicEvent } from '@/lib/types';

export const dynamic = 'force-dynamic';

async function getPublishedEvents(): Promise<PublicEvent[]> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return [];
  const { data, error } = await supabase.from('events_public').select('*').eq('published', true).gte('starts_at', new Date().toISOString()).order('starts_at', { ascending: true }).limit(12);
  if (error || !data) return [];
  return data as PublicEvent[];
}

function dateParts(value: string) {
  const date = new Date(value);
  return { day: new Intl.DateTimeFormat('en', { day: '2-digit', timeZone: 'Africa/Nairobi' }).format(date), month: new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'Africa/Nairobi' }).format(date).toUpperCase(), weekday: new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'Africa/Nairobi' }).format(date).toUpperCase() };
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams;
  const events = await getPublishedEvents();
  const needle = q.trim().toLocaleLowerCase('en');
  const filtered = needle ? events.filter(e => [e.title, e.venue, e.city, e.description ?? ''].some(v => v.toLocaleLowerCase('en').includes(needle))) : events;
  return <><main className="home-main">
    <section className="hero">
      <HeroImageSlideshow/>
      <Link href="/#events" className="hero-brand" aria-label="GoldenReward events">
        <Image src="/images/goldenreward-logo-transparent.png" alt="" width={390} height={88} priority />
      </Link>
      <div className="hero-copy"><h1>Your Ticket to<br/><span>Unforgettable</span> Moments</h1><p>Discover and book tickets for the best events in Kenya.</p></div>
    </section>
    <nav className="home-page-shortcuts" aria-label="Page shortcuts">
      <Link className="home-page-shortcut" href="/#events"><CalendarDays size={22} aria-hidden="true"/><span>Events</span></Link>
      <Link className="home-page-shortcut" href="/my-tickets"><Ticket size={22} aria-hidden="true"/><span>My Tickets</span></Link>
      <Link className="home-page-shortcut" href="/contact"><Mail size={22} aria-hidden="true"/><span>Contact</span></Link>
    </nav>
    <section className="events-section" id="events">
      <Suspense fallback={<div className="search-placeholder"/>}><EventSearch/></Suspense>
      <div className="section-heading"><h2>Upcoming Events</h2></div>
      {q && <p className="search-result-label">Search results for “{q}”</p>}
      {filtered.length > 0 ? <div className="event-grid">{filtered.map(event => {
        const date = dateParts(event.starts_at);
        return <article className="event-card" key={event.id}>
          <Link href={`/events/${encodeURIComponent(event.slug)}`} className="event-poster-link" aria-label={`View ${event.title}`}>
            {event.poster_url ? <Image src={event.poster_url} alt={`${event.title} event poster`} fill sizes="(max-width: 700px) 90vw, (max-width: 1100px) 45vw, 25vw" className="event-poster" unoptimized/> : <div className="poster-placeholder">{event.title}</div>}
            <span className="date-badge"><b>{date.weekday}</b><strong>{date.day}</strong><b>{date.month}</b></span>
          </Link>
          <div className="event-info"><h3>{event.title}</h3><p>◷ {new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Nairobi' }).format(new Date(event.starts_at))}</p><p>⌖ {event.venue}{event.city ? `, ${event.city}` : ''}</p><div className="event-card-bottom"><span>View ticket options</span><Link className="gold-button small" href={`/events/${encodeURIComponent(event.slug)}`}>View Event →</Link></div></div>
        </article>;
      })}</div> : events.length === 0 ? <div className="empty-events"><div className="empty-ticket"><Image src="/images/goldenreward-mark-clean.png" alt="GoldenReward ticket logo" width={122} height={84} className="empty-ticket-logo" /></div><h3>No events published yet</h3><p>New events will appear here as soon as they are published.</p>{needle && <Link href="/#events" className="text-link">Clear search</Link>}</div> : null}
    </section>
  </main><Footer/></>;
}
