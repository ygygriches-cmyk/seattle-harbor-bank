import { db } from '@/lib/db';
import { apiRoute, newReference, parseJsonBody, enforceRateLimit } from '@/lib/api';
import { requireAuth, auditLog } from '@/lib/auth';
import { ApiError } from '@/lib/errors';
import { cleanText } from '@/lib/validation';
import { parseAmountToCents } from '@/lib/format';
import { isCountryCode } from '@/lib/countries';
import { createNotification } from '@/lib/notifications';
import { sendAlertEmail } from '@/lib/email';
import { serializeLoanApplication, LOAN_MAX_CENTS } from '@/lib/loans';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const applications = await db().loanApplication.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  return { applications: applications.map(serializeLoanApplication) };
}, { csrf: false });

export const POST = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  await enforceRateLimit(req, 'loan-application', 10, 3600);
  const body = await parseJsonBody<Record<string, unknown>>(req);

  const amountCents = parseAmountToCents(typeof body.amount === 'string' || typeof body.amount === 'number' ? body.amount : '');
  if (!amountCents || amountCents > LOAN_MAX_CENTS) {
    throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { amount: 'validationAmount' } });
  }

  const applicantName = typeof body.applicantName === 'string' ? cleanText(body.applicantName, 120) : user.fullName;
  if (applicantName.length < 2 || !/^[\p{L}][\p{L}\s.'-]*$/u.test(applicantName)) {
    throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { applicantName: 'validationRequired' } });
  }

  const countryRaw = typeof body.country === 'string' ? body.country.toUpperCase() : user.country;
  if (!isCountryCode(countryRaw)) {
    throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { country: 'validationCountry' } });
  }

  // Linked account: explicit choice must belong to the applicant; otherwise
  // fall back to their earliest open account. The number is snapshotted so
  // the owner can correct it from the admin side.
  let account: { id: string; accountNumber: string } | null = null;
  if (typeof body.accountId === 'string' && body.accountId) {
    account = await db().account.findFirst({
      where: { id: body.accountId, userId: user.id, status: { not: 'CLOSED' } },
      select: { id: true, accountNumber: true },
    });
    if (!account) throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { accountId: 'validationRequired' } });
  } else {
    account = await db().account.findFirst({
      where: { userId: user.id, status: { not: 'CLOSED' } },
      select: { id: true, accountNumber: true },
      orderBy: { openedAt: 'asc' },
    });
  }
  if (!account) {
    throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { accountId: 'validationRequired' } });
  }

  const text = (v: unknown, max: number) => (typeof v === 'string' ? cleanText(v, max) : '');

  const application = await db().loanApplication.create({
    data: {
      reference: newReference('LOAN'),
      userId: user.id,
      accountId: account.id,
      applicantName,
      email: user.email,
      phone: text(body.phone, 32) || user.phone || '',
      addressLine1: text(body.addressLine1, 160) || user.addressLine1 || null,
      addressLine2: text(body.addressLine2, 160) || user.addressLine2 || null,
      city: text(body.city, 100) || user.city || null,
      region: text(body.region, 100) || user.region || null,
      postalCode: text(body.postalCode, 20) || user.postalCode || null,
      country: countryRaw,
      accountNumber: account.accountNumber,
      requestedAmountCents: amountCents,
      currency: 'USD',
      purpose: text(body.purpose, 200) || null,
      status: 'SUBMITTED',
    },
  });

  await auditLog({
    userId: user.id,
    action: 'LOAN_APPLICATION_SUBMITTED',
    entityType: 'LoanApplication',
    entityId: application.id,
    metadata: { reference: application.reference, amountCents: amountCents.toString() },
  });

  await createNotification({
    userId: user.id,
    category: 'ACCOUNT',
    title: 'Loan application submitted',
    body: 'Not approved at this time. Your application is under review.',
    href: '/dashboard/loans',
  });

  // Owner alert: the site owner manages/edit loan applications from the
  // admin panel. Alerting never breaks the customer's request.
  const adminEmail = process.env.ADMIN_ALERT_EMAIL?.trim();
  if (adminEmail) {
    const dollars = `${amountCents / 100n}.${(amountCents % 100n).toString().padStart(2, '0')}`;
    await sendAlertEmail({
      to: adminEmail,
      subject: `New loan application ${application.reference} — ${applicantName} ($${dollars})`,
      text: [
        `Reference: ${application.reference}`,
        `Applicant: ${applicantName}`,
        `Email: ${user.email}`,
        `Amount requested: $${dollars} USD`,
        `Account number: ${account.accountNumber}`,
        `Purpose: ${application.purpose || '—'}`,
        '',
        'Review and edit this application from Dashboard → Loans (admin panel).',
      ].join('\n'),
      replyTo: user.email,
    }).catch(() => false);
  }

  return { ok: true, reference: application.reference, application: serializeLoanApplication(application) };
});
