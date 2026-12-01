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
const transitionDuration = 1_200;

export default function HeroImageSlideshow() {
  const [frameIndex, setFrameIndex] = useState(0);
  const [roundIndex, setRoundIndex] = useState(0);
  const [previousFrameIndex, setPreviousFrameIndex] = useState<number | null>(null);
  const [previousZoomIn, setPreviousZoomIn] = useState(false);
  const [hasTransitioned, setHasTransitioned] = useState(false);
  const [reducedMotion, setReducedMotion] = useState<boolean | null>(null);
  const zoomIn = (frameIndex + roundIndex) % 2 === 0;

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
      setPreviousFrameIndex(frameIndex);
      setPreviousZoomIn(zoomIn);
      setHasTransitioned(true);
      const nextFrameIndex = (frameIndex + 1) % frames.length;
      setFrameIndex(nextFrameIndex);
      if (nextFrameIndex === 0) setRoundIndex((index) => index + 1);
    }, imageDuration);

    return () => window.clearTimeout(timeout);
  }, [frameIndex, reducedMotion, roundIndex, zoomIn]);

  useEffect(() => {
    if (previousFrameIndex === null) return;

    const timeout = window.setTimeout(() => setPreviousFrameIndex(null), transitionDuration);
    return () => window.clearTimeout(timeout);
  }, [previousFrameIndex]);

  return <>
    {previousFrameIndex !== null && <div
      key={`previous-${previousFrameIndex}`}
      className="hero-background hero-background-exit"
      aria-hidden="true"
      style={{
        backgroundImage: `url("${frames[previousFrameIndex]}")`,
        transform: previousZoomIn ? "scale(1.035)" : "scale(1)",
      }}
    />}
    <div
      key={`current-${frameIndex}`}
      className={`hero-background ${hasTransitioned ? "hero-background-enter" : "hero-background-current"} hero-background-zoom-${zoomIn ? "in" : "out"}`}
      aria-hidden="true"
      style={{ backgroundImage: `url("${frames[frameIndex]}")` }}
    />
  </>;
}
