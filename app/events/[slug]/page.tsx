import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import TicketSelector from '@/components/TicketSelector';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import type { PublicEvent, PublicTicketType } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = getSupabaseAdmin();
  if (!supabase) return <><Header/><main className="simple-page"><div className="notice-card"><h1>Events are being prepared</h1><p>Event listings will appear once GoldenReward is connected to its event database.</p><Link href="/" className="gold-button">Back to Home</Link></div></main><Footer/></>;
  const { data: eventData } = await supabase.from('events_public').select('*').eq('slug', slug).eq('published', true).maybeSingle();
  if (!eventData) notFound();
  const event = eventData as PublicEvent;
  const { data: ticketData } = await supabase.from('ticket_types_public').select('*').eq('event_id', event.id).eq('sales_open', true).order('price_kes');
  const tickets = (ticketData ?? []) as PublicTicketType[];
  return <><Header/><main className="event-detail-page">
    <Link href="/#events" className="back-link">← Back to events</Link>
    <section className="event-detail-layout">
      <div className="event-detail-poster">{event.poster_url ? <Image src={event.poster_url} alt={`${event.title} poster`} fill sizes="(max-width: 800px) 100vw, 50vw" unoptimized/> : <div className="poster-placeholder large">{event.title}</div>}</div>
      <div className="event-detail-copy"><span className="eyebrow">EVENT DETAILS</span><h1>{event.title}</h1><p className="event-description">{event.description}</p><p>◷ {new Intl.DateTimeFormat('en-KE', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Africa/Nairobi' }).format(new Date(event.starts_at))}</p><p>⌖ {event.venue}{event.city ? `, ${event.city}` : ''}</p></div>
    </section>
    <section className="ticket-section"><div className="section-heading"><h2>Choose Your Ticket</h2></div><TicketSelector tickets={tickets} eventTitle={event.title}/></section>
  </main><Footer/></>;
}
