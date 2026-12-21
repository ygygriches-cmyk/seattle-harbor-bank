import { randomBytes } from 'node:crypto';
import { db } from './db';
import { sha256 } from './crypto';
import { ApiError } from './errors';
import {
  externalPaymentsEnabledFor,
  isLiveBankingConfigured,
  isSandboxAllowed,
} from './provider-config';
import { submitPaymentToExternalProvider } from './providers/banking';
import type { PaymentKind } from '@/generated/prisma/enums';
import type { User } from '@/generated/prisma/client';

export const MIN_EXTERNAL_PAYMENT_CENTS = 100n; // $1.00
export const MAX_EXTERNAL_PAYMENT_CENTS = 10_000_000n; // $100,000 per order unless provider bridge limit is lower

export function isOutgoingPaymentKind(kind: PaymentKind): boolean {
  return kind === 'WITHDRAWAL' || kind === 'EXTERNAL_TRANSFER' || kind === 'BILL_PAYMENT';
}

export async function createExternalPayment(params: {
  user: User;
  kind: PaymentKind;
  accountId: string;
  amountCents: bigint;
  beneficiaryId: string;
  memo?: string;
  billerReference?: string;
  idempotencyKey: string;
}) {
  const { user, kind, accountId, amountCents, beneficiaryId, idempotencyKey } = params;
  const sandboxUser = user.isSandbox;
  if (sandboxUser && !isSandboxAllowed()) throw new ApiError(403, 'SANDBOX_DISABLED');
  if (!externalPaymentsEnabledFor(user) && !sandboxUser) {
    throw new ApiError(503, 'BANKING_PROVIDER_NOT_CONFIGURED');
  }
  if (amountCents < MIN_EXTERNAL_PAYMENT_CENTS || amountCents > MAX_EXTERNAL_PAYMENT_CENTS) {
    throw new ApiError(400, 'PAYMENT_AMOUNT_LIMIT');
  }
  if (idempotencyKey.length < 8 || idempotencyKey.length > 120) {
    throw new ApiError(400, 'IDEMPOTENCY_KEY_REQUIRED');
  }

  // Fail fast before creating local holds when live provider configuration is absent.
  if (!sandboxUser && !isLiveBankingConfigured()) {
    throw new ApiError(503, 'BANKING_PROVIDER_NOT_CONFIGURED');
  }

  const idemHash = sha256(idempotencyKey).slice(0, 40);
  const created = await db().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`pay:${user.id}:${idemHash}`}))`;
    const existing = await tx.paymentOrder.findUnique({
      where: { userId_idempotencyKey: { userId: user.id, idempotencyKey } },
      include: { beneficiary: true, account: true },
    });
    if (existing) {
      if (existing.kind !== kind || existing.amountCents !== amountCents || existing.accountId !== accountId || existing.beneficiaryId !== beneficiaryId) {
        throw new ApiError(409, 'IDEMPOTENCY_CONFLICT');
      }
      return { order: existing, isNew: false };
    }

    const account = await tx.account.findFirst({
      where: { id: accountId, userId: user.id },
      include: { ledgerAccount: true },
    });
    if (!account) throw new ApiError(404, 'ACCOUNT_NOT_FOUND');
    if (account.status !== 'ACTIVE') {
      throw new ApiError(409, account.status === 'FROZEN' ? 'ACCOUNT_FROZEN' : 'ACCOUNT_NOT_ACTIVE');
    }
    if (account.currency !== 'USD') throw new ApiError(400, 'CURRENCY_MISMATCH');

    const beneficiary = await tx.beneficiary.findFirst({
      where: { id: beneficiaryId, userId: user.id, kind: 'EXTERNAL' },
    });
    if (!beneficiary || beneficiary.status === 'ARCHIVED') {
      throw new ApiError(404, 'BENEFICIARY_NOT_FOUND');
    }
    if (beneficiary.status !== 'VERIFIED') {
      throw new ApiError(409, 'BENEFICIARY_NOT_VERIFIED');
    }

    if (isOutgoingPaymentKind(kind)) {
      await tx.$queryRaw`SELECT "id" FROM "LedgerAccount" WHERE "id" = ${account.ledgerAccountId} FOR UPDATE`;
      const freshLedger = await tx.ledgerAccount.findUniqueOrThrow({ where: { id: account.ledgerAccountId } });
      const holds = await tx.hold.aggregate({
        where: { accountId: account.id, status: 'ACTIVE' },
        _sum: { amountCents: true },
      });
      const available = freshLedger.balanceCents - (holds._sum.amountCents ?? 0n);
      if (available < amountCents) throw new ApiError(409, 'INSUFFICIENT_FUNDS');
    }

    const order = await tx.paymentOrder.create({
      data: {
        userId: user.id,
        accountId: account.id,
        beneficiaryId: beneficiary.id,
        kind,
        status: 'PENDING_PROVIDER',
        amountCents,
        currency: account.currency,
        memo: params.memo?.trim().slice(0, 160) || null,
        billerReference: params.billerReference?.trim().slice(0, 80) || null,
        idempotencyKey,
        provider: sandboxUser ? 'sandbox-banking-simulator' : 'live-banking-bridge',
        isSandbox: sandboxUser,
      },
    });

    if (isOutgoingPaymentKind(kind)) {
      await tx.hold.create({
        data: {
          accountId: account.id,
          paymentOrderId: order.id,
          amountCents,
          status: 'ACTIVE',
        },
      });
    }

    return {
      order: await tx.paymentOrder.findUniqueOrThrow({
        where: { id: order.id },
        include: { beneficiary: true, account: true },
      }),
      isNew: true,
    };
  }, { timeout: 20_000 });

  if (!created.isNew) return { ...created.order, justSubmitted: false };

  // Hand the payment intent to the payment provider. Funds NEVER post to the ledger here:
  // only a verified signed provider webhook (or internal-ledger transfer) can create journal entries.
  let providerReference: string;
  if (sandboxUser) {
    providerReference = `sbx_pay_${randomBytes(10).toString('hex')}`;
  } else {
    try {
      const result = await submitPaymentToExternalProvider({
        orderId: created.order.id,
        kind,
        amountCents,
        currency: created.order.currency,
        idempotencyKey: sha256(`${user.id}:${idempotencyKey}`),
        beneficiaryProviderId: created.order.beneficiary?.providerBeneficiaryId,
        memo: created.order.memo,
        billerReference: created.order.billerReference,
      });
      providerReference = result.providerReference;
    } catch (error) {
      // Preserve uncertain network submissions as PENDING_PROVIDER rather than releasing funds twice.
      if (error instanceof ApiError && error.status === 402) {
        await db().$transaction(async (tx) => {
          await tx.paymentOrder.update({
            where: { id: created.order.id },
            data: { status: 'FAILED', failureCode: error.code },
          });
          await tx.hold.updateMany({
            where: { paymentOrderId: created.order.id, status: 'ACTIVE' },
            data: { status: 'RELEASED', settledAt: new Date() },
          });
        });
      }
      throw error;
    }
  }

  const updated = await db().paymentOrder.update({
    where: { id: created.order.id },
    data: { providerReference, submittedAt: new Date() },
    include: { beneficiary: true, account: true },
  });

  return { ...updated, justSubmitted: true };
}

export function serializePayment(order: {
  id: string;
  kind: string;
  status: string;
  amountCents: bigint;
  currency: string;
  memo: string | null;
  billerReference: string | null;
  providerReference: string | null;
  journalEntryId: string | null;
  failureCode: string | null;
  isSandbox: boolean;
  createdAt: Date;
  settledAt: Date | null;
  account: { id: string; name: string; accountNumber: string; last4?: string } | { id: string; name: string; accountNumber: string };
  beneficiary?: { name: string; bankName: string | null; accountLast4: string | null; status?: string } | null;
}) {
  return {
    id: order.id,
    kind: order.kind,
    status: order.status,
    amountCents: order.amountCents.toString(),
    currency: order.currency,
    memo: order.memo,
    billerReference: order.billerReference,
    providerReference: order.providerReference,
    journalEntryId: order.journalEntryId,
    failureCode: order.failureCode,
    isSandbox: order.isSandbox,
    createdAt: order.createdAt.toISOString(),
    settledAt: order.settledAt?.toISOString() ?? null,
    account: {
      id: order.account.id,
      name: order.account.name,
      last4: order.account.accountNumber.slice(-4),
    },
    beneficiary: order.beneficiary
      ? {
          name: order.beneficiary.name,
          bankName: order.beneficiary.bankName,
          last4: order.beneficiary.accountLast4,
        }
      : null,
  };
}
