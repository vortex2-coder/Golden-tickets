'use client';

import { useEffect, useState } from 'react';

const frames = [
  '/images/hero-event-1.png',
  '/images/hero-event-2.png',
  '/images/hero-event-3.png',
  '/images/hero-event-4.png',
  '/images/hero-event-5.png',
  '/images/hero-event-6.png',
];

const imageDuration = 8_000;

export default function HeroImageSlideshow() {
  const [frameIndex, setFrameIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState<boolean | null>(null);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setReducedMotion(preference.matches);
    updatePreference();
    preference.addEventListener('change', updatePreference);

    return () => preference.removeEventListener('change', updatePreference);
  }, []);

  useEffect(() => {
    frames.forEach((src) => {
      const image = new window.Image();
      image.src = src;
    });
  }, []);

  useEffect(() => {
    if (reducedMotion !== false) return;

    const timeout = window.setTimeout(() => {
      setFrameIndex((index) => (index + 1) % frames.length);
    }, imageDuration);

    return () => window.clearTimeout(timeout);
  }, [frameIndex, reducedMotion]);

  return <div
    key={frameIndex}
    className="hero-background"
    aria-hidden="true"
    style={{ backgroundImage: `url("${frames[frameIndex]}")` }}
  />;
}
