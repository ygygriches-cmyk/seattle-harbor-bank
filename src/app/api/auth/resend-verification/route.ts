import { db } from '@/lib/db';
import { emailSchema } from '@/lib/validation';
import { apiRoute, enforceRateLimit, parseJsonBody } from '@/lib/api';
import { issueVerificationToken } from '@/lib/auth-tokens';
import { sendAuthEmail } from '@/lib/email';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  const body = await parseJsonBody<{ email?: unknown }>(req);
  await enforceRateLimit(req, 'resend-verification', 5, 3600);
  const parsed = emailSchema.safeParse(body.email);
  if (parsed.success) {
    const user = await db().user.findUnique({ where: { email: parsed.data } });
    if (user && !user.emailVerifiedAt) {
      const token = await issueVerificationToken({ userId: user.id, email: user.email, type: 'EMAIL_VERIFICATION' });
      try {
        const sent = await sendAuthEmail({ to: user.email, token, kind: 'verify' });
        return { ok: true, ...(sent.devPath ? { devPath: sent.devPath } : {}) };
      } catch (error) {
        console.error('Resend verification email failed:', (error as Error).name);
      }
    }
  }
  return { ok: true };
});
