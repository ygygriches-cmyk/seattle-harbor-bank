import { db } from '@/lib/db';
import { emailSchema } from '@/lib/validation';
import { apiRoute, enforceRateLimit, parseJsonBody } from '@/lib/api';
import { issueVerificationToken } from '@/lib/auth-tokens';
import { sendAuthEmail } from '@/lib/email';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  const body = await parseJsonBody<{ email?: unknown }>(req);
  await enforceRateLimit(req, 'forgot-password', 6, 3600);
  const parsed = emailSchema.safeParse(body.email);
  if (!parsed.success) return { ok: true };
  const email = parsed.data;
  const user = await db().user.findUnique({ where: { email } });
  if (user && user.status !== 'SUSPENDED') {
    const token = await issueVerificationToken({ userId: user.id, email, type: 'PASSWORD_RESET' });
    try {
      const sent = await sendAuthEmail({ to: email, token, kind: 'reset' });
      return { ok: true, ...(sent.devPath ? { devPath: sent.devPath } : {}) };
    } catch (error) {
      console.error('Password reset email failed:', (error as Error).name);
    }
  }
  return { ok: true };
});
