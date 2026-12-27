import { db } from '@/lib/db';
import { emailSchema } from '@/lib/validation';
import { ApiError } from '@/lib/errors';
import { apiRoute, enforceRateLimit, parseJsonBody } from '@/lib/api';
import { sendPhoneVerification } from '@/lib/phone-verification';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  const body = await parseJsonBody<{ email?: unknown }>(req);
  await enforceRateLimit(req, 'resend-phone-verification', 3, 3600);
  const parsed = emailSchema.safeParse(body.email);
  if (!parsed.success) return { ok: true };
  const user = await db().user.findUnique({ where: { email: parsed.data } });
  if (user?.phoneVerificationRequired && !user.phoneVerifiedAt && user.status !== 'SUSPENDED') {
    await sendPhoneVerification(user.phone);
  }
  return { ok: true };
});
