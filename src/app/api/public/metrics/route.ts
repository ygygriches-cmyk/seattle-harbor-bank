import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiRoute } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async () => {
  const nonSandboxVerified = {
    status: 'ACTIVE' as const,
    isSandbox: false,
    emailVerifiedAt: { not: null },
  };
  const [activeUsers, awards, countryRows, firstUser] = await Promise.all([
    db().user.count({ where: nonSandboxVerified }),
    db().recognition.count({ where: { verifiedAt: { not: null }, verificationUrl: { not: '' } } }),
    db().user.findMany({ where: nonSandboxVerified, select: { country: true }, distinct: ['country'] }),
    db().user.findFirst({ where: { isSandbox: false }, orderBy: { createdAt: 'asc' }, select: { createdAt: true } }),
  ]);

  let startDate: Date | null = null;
  if (process.env.OPERATIONS_START_DATE && /^\d{4}-\d{2}-\d{2}$/.test(process.env.OPERATIONS_START_DATE)) {
    const configured = new Date(`${process.env.OPERATIONS_START_DATE}T00:00:00.000Z`);
    if (!Number.isNaN(configured.getTime()) && configured.getTime() <= Date.now()) startDate = configured;
  } else if (firstUser) {
    startDate = firstUser.createdAt;
  }

  const runningDays = startDate
    ? Math.max(1, Math.floor((Date.now() - startDate.getTime()) / (24 * 3600_000)) + 1)
    : 0;

  const res = NextResponse.json({
    verified: true,
    metrics: {
      activeUsers,
      runningDays,
      awards,
      globalPresence: countryRows.length,
    },
    asOf: new Date().toISOString(),
  });
  res.headers.set('Cache-Control', 'public, max-age=20, s-maxage=30');
  return res;
}, { csrf: false });
