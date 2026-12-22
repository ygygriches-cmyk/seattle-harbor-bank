import { apiRoute } from '@/lib/api';
import { getSessionFromRequest } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req) => {
  const context = await getSessionFromRequest(req);
  if (!context) return { authenticated: false };
  const { user, session } = context;
  return {
    authenticated: true,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      avatarAssetId: user.avatarAssetId,
      country: user.country,
      timezone: user.timezone,
      nickname: user.nickname || null,
      language: user.language,
      isSandbox: user.isSandbox,
      role: user.role,
      twoFactorEnabled: user.twoFactorEnabled,
      identityVerified: user.identityVerified,
    },
    session: {
      expiresAt: session.expiresAt.toISOString(),
      idleExpiresAt: session.idleExpiresAt.toISOString(),
    },
  };
}, { csrf: false });
