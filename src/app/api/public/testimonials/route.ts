
import { db } from '@/lib/db';
import { apiRoute } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async () => {
  const rows = await db().testimonial.findMany({
    where: {
      published: true,
      consentGivenAt: { not: null },
    },
    orderBy: { createdAt: 'desc' },
    take: 6,
    select: {
      id: true,
      authorName: true,
      locationLabel: true,
      quote: true,
      rating: true,
    },
  });

  return { testimonials: rows };
}, { csrf: false });
