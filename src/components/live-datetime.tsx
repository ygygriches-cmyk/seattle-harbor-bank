'use client';

import { useEffect, useState } from 'react';
import { useApp } from '@/components/app-provider';

/**
 * Always displays the device's local date/time so the clock matches the
 * user's phone no matter where they travel. The optional timeZone prop is
 * ignored for display (kept for API compatibility).
 */
export function LiveDateTime({
  timeZone: _timeZone,
  className,
  testId = 'live-clock',
}: {
  timeZone?: string | null;
  className?: string;
  testId?: string;
}) {
  const { bcp47 } = useApp();
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Device local zone only — updates correctly anywhere in the world.
  let label = now.toLocaleString(bcp47, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  try {
    label = new Intl.DateTimeFormat(bcp47, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      // no timeZone → browser/device local
    }).format(now);
  } catch {
    // keep locale string fallback
  }

  return (
    <time dateTime={now.toISOString()} data-testid={testId} className={className}>
      {label}
    </time>
  );
}
