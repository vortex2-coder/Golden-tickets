import type { Metadata } from 'next';
import './globals.css';
import './portals.css';

export const metadata: Metadata = {
  title: 'GoldenReward | Your Ticket to Unforgettable Moments',
  description: 'Discover and book event tickets with GoldenReward.',
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
