import { randomBytes } from 'node:crypto';
import { db } from './db';
import { encryptField, isValidAbaRouting, isValidIban } from './crypto';
import { isValidRoutingOrSandbox } from './validation';
import { ApiError } from './errors';
import {
  isLiveBankingConfigured,
  isSandboxAllowed,
} from './provider-config';
import { verifyExternalBeneficiaryAtProvider } from './providers/banking';
import type { BeneficiaryKind } from '@/generated/prisma/enums';
import type { User } from '@/generated/prisma/client';

export function validateExternalBankDetails(input: {
  country: string;
  routingNumber?: string;
  accountNumber: string;
  isSandbox: boolean;
}): { routing: string | null; account: string; last4: string } {
  const account = input.accountNumber.toUpperCase().replace(/[\s-]/g, '');
  const routingClean = (input.routingNumber || '').toUpperCase().replace(/\s+/g, '');
  const ibanLike = /^[A-Z]{2}/.test(account);

  if (input.isSandbox) {
    const okRouting = !routingClean || isValidRoutingOrSandbox(routingClean, true);
    const okAccount = ibanLike
      ? isValidIban(account) || /^SIM[A-Z0-9]{4,30}$/.test(account)
      : /^\d{4,34}$/.test(account) || /^SIM[A-Z0-9]{4,30}$/.test(account);
    if (!okRouting || !okAccount) throw new ApiError(400, 'INVALID_BANK_DETAILS');
    const last4 = (account.match(/[A-Z0-9]{4}$/)?.[0] || account.slice(-4));
    return { routing: routingClean || null, account, last4 };
  }

  if (ibanLike || input.country !== 'US') {
    if (ibanLike && !isValidIban(account)) throw new ApiError(400, 'INVALID_IBAN');
    if (!ibanLike && !/^([A-Z0-9]{6,34})$/.test(account)) throw new ApiError(400, 'INVALID_BANK_DETAILS');
    if (routingClean && !isValidAbaRouting(routingClean)) throw new ApiError(400, 'INVALID_ROUTING');
    return { routing: routingClean || null, account, last4: account.slice(-4) };
  }

  if (!isValidAbaRouting(routingClean)) throw new ApiError(400, 'INVALID_ROUTING');
  if (!/^\d{4,17}$/.test(account)) throw new ApiError(400, 'INVALID_BANK_DETAILS');
  return { routing: routingClean, account, last4: account.slice(-4) };
}

export function serializeBeneficiary(b: {
  id: string;
  kind: string;
  category: string;
  name: string;
  bankName: string | null;
  routingNumber: string | null;
  accountLast4: string | null;
  targetAccountId: string | null;
  country: string;
  currency: string;
  status: string;
  isSandbox: boolean;
  verifiedAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: b.id,
    kind: b.kind,
    category: b.category,
    name: b.name,
    bankName: b.bankName,
    routingNumber: b.routingNumber ? `${b.routingNumber.slice(0, 2)}••••${b.routingNumber.slice(-2)}` : null,
    accountLast4: b.accountLast4,
    targetAccountId: b.targetAccountId,
    country: b.country,
    currency: b.currency,
    status: b.status,
    isSandbox: b.isSandbox,
    verifiedAt: b.verifiedAt?.toISOString() ?? null,
    createdAt: b.createdAt.toISOString(),
  };
}

export async function createBeneficiary(params: {
  user: User;
  kind: BeneficiaryKind;
  name: string;
  bankName?: string;
  routingNumber?: string;
  accountNumber?: string;
  targetAccountId?: string;
  country: string;
  category?: string;
}) {
  const { user } = params;
  if (user.isSandbox && !isSandboxAllowed()) throw new ApiError(403, 'SANDBOX_DISABLED');
  const name = params.name.trim().slice(0, 120);
  if (name.length < 2) throw new ApiError(400, 'INVALID_NAME');
  const category = ['RECIPIENT', 'BILLER', 'FUNDING_SOURCE'].includes(params.category || '')
    ? params.category!
    : 'RECIPIENT';

  if (params.kind === 'INTERNAL') {
    if (!params.targetAccountId) throw new ApiError(400, 'ACCOUNT_REQUIRED');
    const target = await db().account.findFirst({
      where: { id: params.targetAccountId, userId: user.id, status: { not: 'CLOSED' } },
    });
    if (!target) throw new ApiError(404, 'ACCOUNT_NOT_FOUND');
    const beneficiary = await db().beneficiary.create({
      data: {
        userId: user.id,
        kind: 'INTERNAL',
        category: 'RECIPIENT',
        name,
        bankName: 'Seattle Harbor Ledger',
        targetAccountId: target.id,
        accountLast4: target.accountNumber.slice(-4),
        country: user.country,
        status: 'VERIFIED',
        verifiedAt: new Date(),
        isSandbox: user.isSandbox,
      },
    });
    return { beneficiary: serializeBeneficiary(beneficiary), notice: null as string | null };
  }

  const bankName = (params.bankName || '').trim().slice(0, 120);
  if (bankName.length < 2) throw new ApiError(400, 'INVALID_BANK_DETAILS');
  if (!params.accountNumber) throw new ApiError(400, 'INVALID_BANK_DETAILS');
  const details = validateExternalBankDetails({
    country: params.country,
    routingNumber: params.routingNumber,
    accountNumber: params.accountNumber,
    isSandbox: user.isSandbox,
  });

  const encrypted = encryptField(details.account);
  if (user.isSandbox) {
    const beneficiary = await db().beneficiary.create({
      data: {
        userId: user.id,
        kind: 'EXTERNAL',
        category,
        name,
        bankName,
        routingNumber: details.routing,
        accountNumberEncrypted: encrypted,
        accountLast4: details.last4,
        country: params.country,
        status: 'VERIFIED',
        verifiedAt: new Date(),
        provider: 'sandbox-banking-simulator',
        providerBeneficiaryId: `sbx_ben_${randomBytes(8).toString('hex')}`,
        isSandbox: true,
      },
    });
    return { beneficiary: serializeBeneficiary(beneficiary), notice: null as string | null };
  }

  const beneficiary = await db().beneficiary.create({
    data: {
      userId: user.id,
      kind: 'EXTERNAL',
      category,
      name,
      bankName,
      routingNumber: details.routing,
      accountNumberEncrypted: encrypted,
      accountLast4: details.last4,
      country: params.country,
      status: 'PENDING_VERIFICATION',
      isSandbox: false,
    },
  });

  if (!isLiveBankingConfigured() || !details.routing) {
    return { beneficiary: serializeBeneficiary(beneficiary), notice: 'BANKING_PROVIDER_NOT_CONFIGURED' as string | null };
  }

  try {
    const verified = await verifyExternalBeneficiaryAtProvider({
      beneficiaryId: beneficiary.id,
      userId: user.id,
      name,
      bankName,
      routingNumber: details.routing,
      accountNumber: details.account,
      country: params.country,
    });
    const updated = await db().beneficiary.update({
      where: { id: beneficiary.id },
      data: {
        provider: 'live-banking-bridge',
        providerBeneficiaryId: verified.providerBeneficiaryId,
        status: verified.verified ? 'VERIFIED' : 'PENDING_VERIFICATION',
        verifiedAt: verified.verified ? new Date() : null,
      },
    });
    return {
      beneficiary: serializeBeneficiary(updated),
      notice: verified.verified ? null : ('BENEFICIARY_VERIFICATION_PENDING' as string | null),
    };
  } catch (error) {
    const code = (error as { code?: string }).code || 'BANKING_PROVIDER_UNAVAILABLE';
    return { beneficiary: serializeBeneficiary(beneficiary), notice: code as string | null };
  }
}
