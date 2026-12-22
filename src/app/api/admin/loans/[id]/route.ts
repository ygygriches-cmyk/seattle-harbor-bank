import { db } from '@/lib/db';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireRole, auditLog } from '@/lib/auth';
import { ApiError } from '@/lib/errors';
import { cleanText } from '@/lib/validation';
import { parseAmountToCents } from '@/lib/format';
import { isCountryCode } from '@/lib/countries';
import { createNotification } from '@/lib/notifications';
import { serializeLoanApplication, LOAN_MAX_CENTS } from '@/lib/loans';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STATUSES = new Set(['SUBMITTED', 'UNDER_REVIEW', 'NOT_APPROVED']);

export const PATCH = apiRoute(async (req, ctx) => {
  const { user } = await requireRole(req, ['ADMIN']);
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const existing = await db().loanApplication.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'LOAN_APPLICATION_NOT_FOUND');

  const body = await parseJsonBody<Record<string, unknown>>(req);
  const data: Record<string, unknown> = {};
  const text = (field: string, max: number) => {
    if (body[field] !== undefined) {
      if (typeof body[field] !== 'string' || body[field].trim().length > max) {
        throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { [field]: 'validationText' } });
      }
      data[field] = cleanText(body[field], max);
    }
  };

  if (body.applicantName !== undefined) {
    const applicantName = typeof body.applicantName === 'string' ? cleanText(body.applicantName, 120) : '';
    if (applicantName.length < 2 || !/^[\p{L}][\p{L}\s.'-]*$/u.test(applicantName)) {
      throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { applicantName: 'validationRequired' } });
    }
    data.applicantName = applicantName;
  }

  if (body.amount !== undefined) {
    const cents = parseAmountToCents(typeof body.amount === 'string' || typeof body.amount === 'number' ? body.amount : '');
    if (!cents || cents > LOAN_MAX_CENTS) {
      throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { amount: 'validationAmount' } });
    }
    data.requestedAmountCents = cents;
  }

  if (body.accountNumber !== undefined) {
    const accountNumber = typeof body.accountNumber === 'string' ? body.accountNumber.replace(/[\s-]/g, '') : '';
    if (!/^\d{4,24}$/.test(accountNumber)) {
      throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { accountNumber: 'validationText' } });
    }
    data.accountNumber = accountNumber;
  }

  if (body.country !== undefined) {
    const country = typeof body.country === 'string' ? body.country.toUpperCase() : '';
    if (!isCountryCode(country)) {
      throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { country: 'validationCountry' } });
    }
    data.country = country;
  }

  if (body.status !== undefined) {
    if (typeof body.status !== 'string' || !STATUSES.has(body.status)) {
      throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { status: 'validationRequired' } });
    }
    data.status = body.status;
    data.reviewedAt = body.status === 'SUBMITTED' ? null : new Date();
  }

  for (const [field, max] of [
    ['phone', 32],
    ['addressLine1', 160],
    ['addressLine2', 160],
    ['city', 100],
    ['region', 100],
    ['postalCode', 20],
    ['purpose', 200],
    ['adminNote', 500],
  ] as Array<[string, number]>) {
    text(field, max);
  }

  const updated = await db().loanApplication.update({ where: { id }, data: data as never });

  await auditLog({
    userId: user.id,
    action: 'ADMIN_LOAN_UPDATED',
    entityType: 'LoanApplication',
    entityId: updated.id,
    metadata: { reference: updated.reference, fields: Object.keys(data).join(',') },
  });

  if (data.status !== undefined) {
    await createNotification({
      userId: updated.userId,
      category: 'ACCOUNT',
      title: 'Loan application update',
      body: `Your loan application ${updated.reference} is now ${updated.status.replace(/_/g, ' ').toLowerCase()}.`,
      href: '/dashboard/loans',
    }).catch(() => undefined);
  }

  return { ok: true, application: serializeLoanApplication(updated) };
});
