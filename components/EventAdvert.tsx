'use client';

import { useEffect, useState } from 'react';
import { Mail, MessageCircle, Pause, Phone, Play } from 'lucide-react';
import { site } from '@/lib/site';

const contactMethods = {
  email: {
    label: 'EMAIL',
    value: site.email,
    href: `mailto:${site.email}`,
    Icon: Mail,
  },
  phone: {
    label: 'PHONE',
    value: site.phoneDisplay,
    href: `tel:${site.phoneTel}`,
    Icon: Phone,
  },
  whatsapp: {
    label: 'WHATSAPP',
    value: site.phoneDisplay,
    href: site.whatsapp,
    Icon: MessageCircle,
  },
} as const;

type ContactMethod = keyof typeof contactMethods;
type AdStep = {
  message?: string;
  contact?: ContactMethod;
  durationMs?: number;
};
type AdChapter = {
  eyebrow: string;
  heading?: string;
  steps: AdStep[];
};

const defaultStepDuration = 4_200;
const chapters: AdChapter[] = [
  {
    eyebrow: 'FOR EVENT ORGANISERS',
    steps: [{ durationMs: 2_800 }],
  },
  {
    eyebrow: 'EVENT ORGANISERS',
    heading: 'Bring your event to the crowd',
    steps: [
      { message: 'Contact our team to request an event listing.' },
      { message: 'How can you get your event listed?' },
      { message: 'Share your event date.' },
      { message: 'Share your event venue.' },
      { message: 'Share your event location.' },
      { message: 'Describe your event.' },
      { message: 'Share your event poster and ticket details.' },
    ],
  },
  {
    eyebrow: 'OUR LISTING PROCESS',
    heading: 'How your event will be listed on our platform',
    steps: [
      { message: 'Our team will review your information.' },
      { message: 'Our team will confirm the next steps.' },
      { message: 'Our team will contact you about your request.' },
      { message: 'We will help prepare your event for the platform.' },
    ],
  },
  {
    eyebrow: 'CONTACT GOLDENREWARD',
    heading: 'For enquiries and more information, contact us',
    steps: [
      { contact: 'email', durationMs: 5_000 },
      { contact: 'phone', durationMs: 5_000 },
      { contact: 'whatsapp', durationMs: 5_000 },
    ],
  },
  {
    eyebrow: 'THANK YOU',
    heading: 'Thank you for choosing GoldenReward!',
    steps: [
      { message: 'We wish you an amazing experience as you explore our platform.' },
    ],
  },
  {
    eyebrow: 'FOR EVENT ATTENDEES',
    steps: [{ durationMs: 2_800 }],
  },
  {
    eyebrow: 'EVENT ATTENDEES',
    heading: 'Your Ticket to Unforgettable Moments',
    steps: [
      { message: 'Browse the Events page for events published on GoldenReward.' },
      { message: 'Select an event to view its date, venue and description.' },
      { message: 'See the ticket types and prices the organiser has published.' },
    ],
  },
  {
    eyebrow: 'EXPLORE TICKETS',
    heading: 'Choose the ticket that suits you',
    steps: [
      { message: 'Choose an available ticket type and quantity, when listed.' },
      { message: 'Continue to Checkout to review the current purchase status.' },
    ],
  },
  {
    eyebrow: 'PURCHASE STATUS',
    heading: 'Ticket purchases are not enabled yet',
    steps: [
      { message: 'Checkout is not connected to a payment provider. No payment is requested.' },
      { message: 'No order is marked paid and no ticket is issued in this version.' },
      { message: 'Ticket wallet access, QR tickets and entry scanning are not active yet.' },
    ],
  },
  {
    eyebrow: 'WELCOME',
    heading: 'Welcome to GoldenReward',
    steps: [
      { message: 'Explore published events and check back as new experiences are added.' },
      { message: 'Discover events and get ready for unforgettable moments.' },
    ],
  },
];

export default function EventAdvert() {
  const [adPosition, setAdPosition] = useState({ chapterIndex: 0, stepIndex: 0 });
  const [isPaused, setIsPaused] = useState(false);
  const chapter = chapters[adPosition.chapterIndex];
  const step = chapter.steps[adPosition.stepIndex];

  useEffect(() => {
    if (isPaused) return;

    const timeout = window.setTimeout(() => {
      setAdPosition(({ chapterIndex, stepIndex }) => {
        const currentChapter = chapters[chapterIndex];
        if (stepIndex + 1 < currentChapter.steps.length) {
          return { chapterIndex, stepIndex: stepIndex + 1 };
        }

        return {
          chapterIndex: (chapterIndex + 1) % chapters.length,
          stepIndex: 0,
        };
      });
    }, step.durationMs ?? defaultStepDuration);

    return () => window.clearTimeout(timeout);
  }, [adPosition, isPaused, step.durationMs]);

  return <aside className="event-advert" data-paused={isPaused} aria-label="GoldenReward event information">
    <button
      className="event-advert-toggle"
      type="button"
      aria-label={isPaused ? 'Resume advertisement' : 'Pause advertisement'}
      aria-pressed={isPaused}
      onClick={() => setIsPaused((paused) => !paused)}
    >
      {isPaused ? <Play size={16} aria-hidden="true"/> : <Pause size={16} aria-hidden="true"/>}
    </button>
    <div className="event-advert-heading">
      <p className="event-advert-eyebrow">{chapter.eyebrow}</p>
      {chapter.heading && <h2>{chapter.heading}</h2>}
    </div>
    <div
      key={`${adPosition.chapterIndex}-${adPosition.stepIndex}`}
      className="event-advert-scene"
      style={{ animationDuration: `${step.durationMs ?? defaultStepDuration}ms` }}
    >
      {step.message && <p className="event-advert-message">{step.message}</p>}
      {step.contact && (() => {
        const contact = contactMethods[step.contact];
        const Icon = contact.Icon;
        const isWhatsApp = step.contact === 'whatsapp';

        return <a
          className="event-advert-contact"
          href={contact.href}
          target={isWhatsApp ? '_blank' : undefined}
          rel={isWhatsApp ? 'noopener noreferrer' : undefined}
        >
          <Icon size={24} aria-hidden="true"/>
          <span>
            <small>{isWhatsApp ? 'CHAT WITH US ON WHATSAPP' : contact.label}</small>
            <strong>{contact.value}</strong>
          </span>
        </a>;
      })()}
    </div>
  </aside>;
}
