import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Link from 'next/link';
import { ArrowLeft, Mail, MessageCircle, Phone } from 'lucide-react';
import { site } from '@/lib/site';

export default function ContactPage() {
  return <><Header/><main className="simple-page contact-page"><Link href="/#events" className="back-link page-return"><ArrowLeft size={18} aria-hidden="true"/>Back to Events</Link><div className="page-intro"><span className="eyebrow">WE ARE HERE TO HELP</span><h1>Contact GoldenReward</h1><p>Reach our support team or ask us about publishing an event.</p></div><div className="contact-grid"><a href={`mailto:${site.email}`} className="contact-card"><Mail/><h2>Email us</h2><p>{site.email}</p></a><a href={`tel:${site.phoneTel}`} className="contact-card"><Phone/><h2>Call us</h2><p>{site.phoneDisplay}</p></a><a href={site.whatsapp} target="_blank" rel="noopener noreferrer" className="contact-card"><MessageCircle/><h2>WhatsApp</h2><p>Chat with our team</p></a></div><section className="notice-card organiser-contact"><h2>Want to publish an event?</h2><p>Contact our team by email or WhatsApp and we will guide you through the organiser onboarding process.</p><a className="gold-button" href={`mailto:${site.email}?subject=${encodeURIComponent('I want to publish an event')}`}>Contact the team</a></section></main><Footer/></>;
}
