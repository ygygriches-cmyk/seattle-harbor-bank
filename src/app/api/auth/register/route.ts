import { db } from '@/lib/db';
import { hashPassword } from '@/lib/crypto';
import { registrationSchema, fieldErrorsFromZod, normalizePhone } from '@/lib/validation';
import { ApiError } from '@/lib/errors';
import { apiRoute, clientIp, enforceRateLimit, getClientUserAgent, newReference, parseJsonBody } from '@/lib/api';
import { createAccountTx } from '@/lib/accounts';
import { issueVerificationToken } from '@/lib/auth-tokens';
import { sendAuthEmail } from '@/lib/email';
import { getCountry } from '@/lib/countries';
import { auditLog } from '@/lib/auth';
import { isPhoneVerificationConfigured, sendPhoneVerification } from '@/lib/phone-verification';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  const body = await parseJsonBody<Record<string, unknown>>(req);
  await enforceRateLimit(req, 'register', 8, 3600);

  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: fieldErrorsFromZod(parsed.error) });
  }
  const input = parsed.data;
  const existing = await db().user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) throw new ApiError(409, 'EMAIL_ALREADY_REGISTERED');

  const phone = normalizePhone(input.phone, input.phoneCountry || input.country);
  if (!phone) throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { phone: 'validationPhone' } });

  if (!isPhoneVerificationConfigured()) throw new ApiError(503, 'PHONE_VERIFICATION_NOT_CONFIGURED');
  await sendPhoneVerification(phone);

  const passwordHash = await hashPassword(input.password);
  const countryInfo = getCountry(input.country);

  const user = await db().$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email: input.email,
        fullName: input.fullName,
        phone,
        country: input.country,
        phoneCountry: input.phoneCountry || input.country,
        addressLine1: input.addressLine1,
        addressLine2: input.addressLine2 || null,
        city: input.city,
        region: input.region || null,
        postalCode: input.postalCode,
        language: input.language,
        timezone: countryInfo.timeZone,
        passwordHash,
        status: 'PENDING_VERIFICATION',
        phoneVerificationRequired: true,
        isSandbox: false,
      },
    });

    // Real customer accounts open at $0.00. No opening balance is fabricated.
    await createAccountTx(
      {
        userId: created.id,
        type: 'CHECKING',
        name: 'Personal Checking',
        isSandbox: false,
      },
      tx,
    );

    await auditLog(
      {
        userId: created.id,
        action: 'CUSTOMER_REGISTERED',
        entityType: 'User',
        entityId: created.id,
        metadata: { country: input.country, language: input.language, startingBalanceCents: '0' },
        ipAddress: clientIp(req),
        userAgent: getClientUserAgent(req),
      },
      tx,
    );
    return created;
  });

  const token = await issueVerificationToken({ userId: user.id, email: user.email, type: 'EMAIL_VERIFICATION' });
  try {
    const email = await sendAuthEmail({ to: user.email, token, kind: 'verify' });
    const params = new URLSearchParams({ registered: '1', email: user.email });
    return {
      ok: true,
      redirectTo: `/login?${params.toString()}`,
      phoneVerificationPending: true,
      messageReference: newReference('REG'),
      ...(email.devPath ? { devPath: email.devPath } : {}),
    };
  } catch (error) {
    console.error('Verification email failed:', (error as Error).name);
    throw new ApiError(502, 'EMAIL_DELIVERY_FAILED', { redirectTo: '/login?emailFailed=1' });
  }
});
