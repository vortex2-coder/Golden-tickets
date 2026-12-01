import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Link from 'next/link';

export default function CheckoutPage() {
  return <><Header/><main className="simple-page"><section className="notice-card"><span className="eyebrow">SECURE CHECKOUT</span><h1>Checkout is being prepared</h1><p>GoldenReward is not connected to a payment provider yet. No payment will be requested, no order will be marked as paid, and no ticket will be issued in this version.</p><p>Once you select a payment gateway, this page will securely collect the buyer’s phone number and email, create an order, and wait for verified server-side payment confirmation before issuing tickets.</p><Link href="/" className="gold-button">Return to Events</Link></section></main><Footer/></>;
}
