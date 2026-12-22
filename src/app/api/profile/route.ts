import { db } from '@/lib/db';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { auditLog, requireAuth } from '@/lib/auth';
import { normalizePhone, emailSchema, cleanText } from '@/lib/validation';
import { verifyPassword } from '@/lib/crypto';
import { issueVerificationToken } from '@/lib/auth-tokens';
import { sendAuthEmail } from '@/lib/email';
import { ApiError } from '@/lib/errors';
import { getCountry, isCountryCode } from '@/lib/countries';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const accounts = await db().account.findMany({
    where: { userId: user.id },
    select: { id: true, name: true, type: true, currency: true, status: true, accountNumber: true, openedAt: true, isSandbox: true },
    orderBy: { openedAt: 'asc' },
  });
  return {
    profile: {
      id: user.id,
      fullName: user.fullName,
      nickname: user.nickname || '',
      pendingEmail: user.pendingEmail || null,
      email: user.email,
      emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
      phone: user.phone,
      phoneCountry: user.phoneCountry,
      country: user.country,
      addressLine1: user.addressLine1 || '',
      addressLine2: user.addressLine2 || '',
      city: user.city || '',
      region: user.region || '',
      postalCode: user.postalCode || '',
      language: user.language,
      timezone: user.timezone,
      avatarAssetId: user.avatarAssetId,
      avatarUrl: user.avatarAssetId ? `/api/profile/avatar/${user.avatarAssetId}` : null,
      identityVerified: user.identityVerified,
      isSandbox: user.isSandbox,
      twoFactorEnabled: user.twoFactorEnabled,
      memberSince: user.createdAt.toISOString(),
      notifyEmail: user.notifyEmail,
      notifySecurity: user.notifySecurity,
      notifyTransactions: user.notifyTransactions,
      notifyMarketing: user.notifyMarketing,
    },
    accounts: accounts.map((a) => ({ ...a, openedAt: a.openedAt.toISOString() })),
  };
}, { csrf: false });

export const PATCH = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const body = await parseJsonBody<Record<string, unknown>>(req);

  const data: Record<string, unknown> = {};
  if (body.fullName !== undefined) {
    if (user.identityVerified) throw new ApiError(409, 'NAME_LOCKED_KYC');
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    if (fullName.length < 2 || fullName.length > 120 || !/^[\p{L}][\p{L}\s.'-]*$/u.test(fullName)) {
      throw new ApiError(400, 'INVALID_NAME');
    }
    data.fullName = fullName;
  }

  let nextCountry = user.country;
  if (body.country !== undefined) {
    if (typeof body.country !== 'string' || !isCountryCode(body.country.toUpperCase())) {
      throw new ApiError(400, 'INVALID_COUNTRY');
    }
    nextCountry = body.country.toUpperCase();
    data.country = nextCountry;
    data.timezone = getCountry(nextCountry).timeZone;
  }
  if (body.timezone !== undefined) {
    if (typeof body.timezone !== 'string' || !getCountry(nextCountry).timeZones.includes(body.timezone)) {
      throw new ApiError(400, 'INVALID_TIMEZONE');
    }
    data.timezone = body.timezone;
  }

  if (body.phone !== undefined || body.phoneCountry !== undefined || body.country !== undefined) {
    const rawPhone = body.phone !== undefined ? String(body.phone) : user.phone;
    const phoneCountry = typeof body.phoneCountry === 'string' && isCountryCode(body.phoneCountry.toUpperCase())
      ? body.phoneCountry.toUpperCase()
      : body.phone !== undefined ? nextCountry : user.phoneCountry;
    const normalized = rawPhone.trim() ? normalizePhone(rawPhone, phoneCountry) : '';
    if (normalized === null || (rawPhone.trim() && !normalized)) {
      throw new ApiError(400, 'INVALID_PHONE', { fieldErrors: { phone: 'validationPhone' } });
    }
    data.phone = normalized || '';
    data.phoneCountry = phoneCountry;
  }

  const textFields: Array<[string, number]> = [
    ['addressLine1', 160],
    ['addressLine2', 160],
    ['city', 100],
    ['region', 100],
    ['postalCode', 20],
  ];
  for (const [field, max] of textFields) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== 'string' || body[field].trim().length > max) {
        throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { [field]: 'validationText' } });
      }
      data[field] = body[field].trim();
    }
  }

  if (body.nickname !== undefined) {
    const nickname = typeof body.nickname === 'string' ? cleanText(body.nickname, 40) : '';
    if (nickname.length > 40) {
      throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { nickname: 'validationText' } });
    }
    data.nickname = nickname || null;
  }

  // Verified email change: never switch the sign-in email until the new
  // address confirms via the emailed link (see /api/auth/verify-email).
  let emailChange: { newEmail: string; devPath?: string } | null = null;
  if (body.email !== undefined) {
    const parsed = emailSchema.safeParse(body.email);
    if (!parsed.success) {
      throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { email: 'validationEmail' } });
    }
    const newEmail = parsed.data;
    if (newEmail !== user.email.toLowerCase()) {
      const clash = await db().user.findUnique({ where: { email: newEmail }, select: { id: true } });
      if (clash && clash.id !== user.id) throw new ApiError(409, 'EMAIL_ALREADY_REGISTERED');
      const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
      if (!currentPassword || !(await verifyPassword(currentPassword, user.passwordHash))) {
        throw new ApiError(403, 'INVALID_CURRENT_PASSWORD', { fieldErrors: { currentPassword: 'validationRequired' } });
      }
      emailChange = { newEmail };
      data.pendingEmail = newEmail;
    }
  }

  const updated = await db().user.update({ where: { id: user.id }, data: data as never });

  if (emailChange) {
    const token = await issueVerificationToken({ userId: user.id, email: emailChange.newEmail, type: 'EMAIL_VERIFICATION' });
    try {
      const sent = await sendAuthEmail({ to: emailChange.newEmail, token, kind: 'verify' });
      if (sent.devPath) emailChange.devPath = sent.devPath;
    } catch {
      await db().user.update({ where: { id: user.id }, data: { pendingEmail: null } }).catch(() => undefined);
      throw new ApiError(502, 'EMAIL_DELIVERY_FAILED');
    }
    await auditLog({
      userId: user.id,
      action: 'PROFILE_EMAIL_CHANGE_REQUESTED',
      entityType: 'User',
      entityId: user.id,
      metadata: { pendingEmail: emailChange.newEmail },
    });
  }
  await auditLog({
    userId: user.id,
    action: 'PROFILE_UPDATED',
    entityType: 'User',
    entityId: user.id,
    metadata: { fields: Object.keys(data).join(',') },
  });

  return {
    ok: true,
    ...(emailChange ? { emailChangePending: true, pendingEmail: emailChange.newEmail, ...(emailChange.devPath ? { devPath: emailChange.devPath } : {}) } : {}),
    profile: {
      fullName: updated.fullName,
      nickname: updated.nickname || '',
      pendingEmail: updated.pendingEmail || null,
      email: updated.email,
      phone: updated.phone,
      country: updated.country,
      language: updated.language,
      timezone: updated.timezone,
      addressLine1: updated.addressLine1 || '',
      addressLine2: updated.addressLine2 || '',
      city: updated.city || '',
      region: updated.region || '',
      postalCode: updated.postalCode || '',
    },
  };
});
