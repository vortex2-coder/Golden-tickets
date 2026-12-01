import Image from 'next/image';
import Link from 'next/link';

export default function Header() {
  return <header className="site-header">
    <Link href="/#events" className="brand" aria-label="GoldenReward events">
      <Image src="/images/goldenreward-logo.jpg" alt="GoldenReward golden ticket logo" width={390} height={88} priority />
    </Link>
  </header>;
}
