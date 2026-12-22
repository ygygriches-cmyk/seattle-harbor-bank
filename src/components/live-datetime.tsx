'use client';

import { useEffect, useState } from 'react';
import { useApp } from '@/components/app-provider';

export function LiveDateTime({
  timeZone,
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
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  let label = now.toLocaleString(bcp47);
  try {
    label = new Intl.DateTimeFormat(bcp47, {
      dateStyle: 'medium',
      timeStyle: 'medium',
      timeZone: timeZone || undefined,
    }).format(now);
  } catch {
    // Fall back to the browser locale/time zone if the stored zone is invalid.
  }

  return (
    <time dateTime={now.toISOString()} data-testid={testId} className={className}>
      {label}
    </time>
  );
}
