import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireAuth } from '@/lib/auth';
import { db } from '@/lib/db';
import { parseAmountToCents } from '@/lib/format';
import { createExternalPayment, serializePayment } from '@/lib/payments';
import { ApiError } from '@/lib/errors';
import type { PaymentKind } from '@/generated/prisma/enums';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const KINDS = new Set(['DEPOSIT', 'WITHDRAWAL', 'EXTERNAL_TRANSFER', 'BILL_PAYMENT']);

export const GET = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const status = req.nextUrl.searchParams.get('status');
  const kind = req.nextUrl.searchParams.get('kind');
  const orders = await db().paymentOrder.findMany({
    where: {
      userId: user.id,
      ...(status && ['PENDING_PROVIDER', 'PROCESSING', 'SETTLED', 'FAILED', 'CANCELLED'].includes(status) ? { status: status as never } : {}),
      ...(kind && KINDS.has(kind) ? { kind: kind as never } : {}),
    },
    include: { account: true, beneficiary: true },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return { payments: orders.map(serializePayment) };
}, { csrf: false });

export const POST = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const body = await parseJsonBody<Record<string, unknown>>(req);
  const kind = typeof body.kind === 'string' && KINDS.has(body.kind) ? (body.kind as PaymentKind) : null;
  if (!kind) throw new ApiError(400, 'INVALID_PAYMENT_TYPE');
  const accountId = typeof body.accountId === 'string' ? body.accountId : '';
  const beneficiaryId = typeof body.beneficiaryId === 'string' ? body.beneficiaryId : '';
  if (!accountId) throw new ApiError(400, 'ACCOUNT_REQUIRED');
  if (!beneficiaryId) throw new ApiError(400, 'BENEFICIARY_REQUIRED');
  const amountCents = typeof body.amount === 'string' || typeof body.amount === 'number'
    ? parseAmountToCents(body.amount)
    : null;
  if (!amountCents) throw new ApiError(400, 'INVALID_AMOUNT', { fieldErrors: { amount: 'validationAmount' } });

  const created = await createExternalPayment({
    user,
    kind,
    accountId,
    beneficiaryId,
    amountCents,
    memo: typeof body.memo === 'string' ? body.memo : undefined,
    billerReference: typeof body.billerReference === 'string' ? body.billerReference : undefined,
    idempotencyKey: typeof body.idempotencyKey === 'string' ? body.idempotencyKey : '',
  });
  return {
    ok: true,
    status: created.status,
    payment: serializePayment(created),
    providerConfirmationRequired: true,
  };
});
