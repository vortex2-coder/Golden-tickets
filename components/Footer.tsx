import { Mail, Phone, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { site } from '@/lib/site';

export default function Footer() {
  return <footer className="site-footer">
    <div className="footer-main">
      <section className="support-block">
        <h2>Need Help?</h2>
        <a href={`mailto:${site.email}`}><Mail size={20}/> <span>{site.email}</span></a>
        <a href={`tel:${site.phoneTel}`}><Phone size={20}/> <span>{site.phoneDisplay}</span></a>
        <a href={site.whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle size={20}/> <span>Chat on WhatsApp</span></a>
      </section>
      <section className="organiser-block">
        <h2>For Event Organisers</h2>
        <p>Want to publish an event? Contact our team and let’s make it happen.</p>
        <Link className="gold-button" href="/contact">Get in Touch</Link>
      </section>
    </div>
    <div className="footer-bottom"><em>{site.tagline}</em><span>© {new Date().getFullYear()} GoldenReward. All rights reserved.</span></div>
  </footer>;
}
