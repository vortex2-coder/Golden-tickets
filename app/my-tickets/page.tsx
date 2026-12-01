import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import MyTicketsAccess from '@/components/MyTicketsAccess';

export default function MyTicketsPage() {
  return <><Header/><main className="simple-page my-tickets-page"><Link href="/#events" className="back-link page-return"><ArrowLeft size={18} aria-hidden="true"/>Back to Events</Link><div className="page-intro"><span className="eyebrow">YOUR GOLDENREWARD WALLET</span><h1>My Tickets</h1><p>Access tickets purchased with your email address.</p></div><MyTicketsAccess/><div className="private-notice"><strong>Your tickets stay private.</strong><span>Access is granted only after a successful purchase and email verification.</span></div></main><Footer/></>;
}
