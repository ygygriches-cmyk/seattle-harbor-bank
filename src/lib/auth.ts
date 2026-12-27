import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { db, type DbTx } from './db';
import { randomToken, sha256 } from './crypto';
import { ApiError } from './errors';
import { clientIp, getClientUserAgent, readCookie } from './api';
import type { Session, User } from '@/generated/prisma/client';
export const SESSION_COOKIE = 'shb_session';
export const MFA_TICKET_COOKIE = 'shb_mfa_ticket';
const SESSION_ABSOLUTE_HOURS = 12;
const SESSION_IDLE_MINUTES = 30;
const SESSION_REFRESH_INTERVAL = 5 * 60_000;
export type SessionContext = {
  session: Session;
  user: User;
};
function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  };
}
export function setSessionCookie(res: NextResponse, token: string) {
  res.cookies.set(
    SESSION_COOKIE,
    token,
    sessionCookieOptions(SESSION_ABSOLUTE_HOURS * 3600),
  );
}
export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, '', sessionCookieOptions(0));
  res.cookies.set(MFA_TICKET_COOKIE, '', sessionCookieOptions(0));
}
export async function createSessionForUser(
  userId: string,
  req: Request,
  mfaVerified = false,
) {
  const token = randomToken(32);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + SESSION_ABSOLUTE_HOURS * 3600_000,
  );
  const idleExpiresAt = new Date(
    now.getTime() + SESSION_IDLE_MINUTES * 60_000,
  );
  const session = await db().session.create({
    data: {
      tokenHash: sha256(token),
      userId,
      expiresAt,
      idleExpiresAt,
      lastSeenAt: now,
      stepUpAt: mfaVerified ? now : null,
      ipAddress: clientIp(req),
      userAgent: getClientUserAgent(req),
    },
  });
  return { token, session };
}
export async function getSessionByToken(
  token: string | undefined | null,
): Promise<SessionContext | null> {
  if (!token || token.length < 20 || token.length > 512) {
    return null;
  }
  const now = new Date();
  const session = await db().session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: true },
  });
  if (!session || session.revokedAt) {
    return null;
  }
  if (session.expiresAt <= now || session.idleExpiresAt <= now) {
    await db().session.updateMany({
      where: {
        id: session.id,
        revokedAt: null,
      },
      data: { revokedAt: now },
    });
    return null;
  }
  const { user } = session;
  if (user.status !== 'ACTIVE' || !user.emailVerifiedAt || (user.phoneVerificationRequired && !user.phoneVerifiedAt)) {
    return null;
  }
  if (
    now.getTime() - session.lastSeenAt.getTime() >=
    SESSION_REFRESH_INTERVAL
  ) {
    const idleExpiresAt = new Date(
      now.getTime() + SESSION_IDLE_MINUTES * 60_000,
    );
    await db().session.updateMany({
      where: {
        id: session.id,
        revokedAt: null,
        lastSeenAt: session.lastSeenAt,
        expiresAt: { gt: now },
        idleExpiresAt: { gt: now },
      },
      data: {
        lastSeenAt: now,
        idleExpiresAt,
      },
    });
  }
  return { session, user };
}
export async function getSessionFromRequest(
  req: Request,
): Promise<SessionContext | null> {
  return getSessionByToken(readCookie(req, SESSION_COOKIE));
}
export async function getServerSession(): Promise<SessionContext | null> {
  const store = await cookies();
  return getSessionByToken(
    store.get(SESSION_COOKIE)?.value,
  );
}
export async function requireAuth(
  req: Request,
): Promise<SessionContext> {
  const context = await getSessionFromRequest(req);
  if (!context) {
    throw new ApiError(401, 'UNAUTHORIZED');
  }
  return context;
}
export async function requireStepUp(
  req: Request,
): Promise<SessionContext> {
  const context = await requireAuth(req);
  const threshold = Date.now() - 5 * 60_000;
  if (
    !context.session.stepUpAt ||
    context.session.stepUpAt.getTime() < threshold
  ) {
    throw new ApiError(403, 'STEP_UP_REQUIRED');
  }
  return context;
}
export async function requireOwner(
  req: Request,
): Promise<SessionContext> {
  const context = await requireAuth(req);
  if (context.user.role !== 'OWNER') {
    throw new ApiError(403, 'FORBIDDEN');
  }
  return context;
}
export async function requireAdmin(
  req: Request,
): Promise<SessionContext> {
  const context = await requireAuth(req);
  if (
    context.user.role !== 'ADMIN' &&
    context.user.role !== 'OWNER'
  ) {
    throw new ApiError(403, 'FORBIDDEN');
  }
  return context;
}
export async function requireRole(
  req: Request,
  roles: Array<'SUPPORT' | 'ADMIN'>,
): Promise<SessionContext> {
  const context = await requireAuth(req);
  const role = context.user.role;
  if (
    role !== 'OWNER' &&
    role !== 'ADMIN' &&
    !roles.includes(role as 'SUPPORT')
  ) {
    throw new ApiError(403, 'FORBIDDEN');
  }
  return context;
}
export async function auditLog(
  params: {
    userId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: Record<string, string | number | boolean | null>;
    ipAddress?: string | null;
    userAgent?: string | null;
  },
  tx?: DbTx,
) {
  const client = tx || db();
  await client.auditLog.create({
    data: {
      userId: params.userId ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      ...(params.metadata ? { metadata: params.metadata } : {}),
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
    },
  });
}
export async function auditFromRequest(
  req: Request,
  userId: string | null | undefined,
  action: string,
  entityType: string,
  entityId?: string | null,
  metadata?: Record<string, string | number | boolean | null>,
) {
  await auditLog({
    userId,
    action,
    entityType,
    entityId,
    metadata,
    ipAddress: clientIp(req),
    userAgent: getClientUserAgent(req),
  });
}
export async function safeAuditFromRequest(
  req: Request,
  userId: string | null | undefined,
  action: string,
  entityType: string,
  entityId?: string | null,
  metadata?: Record<string, string | number | boolean | null>,
) {
  try {
    await auditFromRequest(
      req,
      userId,
      action,
      entityType,
      entityId,
      metadata,
    );
  } catch (error) {
    console.error(
      'Audit log write failed:',
      action,
      (error as Error).name,
    );
  }
}
