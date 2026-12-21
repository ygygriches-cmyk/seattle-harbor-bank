import { db } from '@/lib/db';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireAuth, auditLog } from '@/lib/auth';
import { createBeneficiary, serializeBeneficiary } from '@/lib/beneficiaries';
import { isCountryCode } from '@/lib/countries';
import type { BeneficiaryKind } from '@/generated/prisma/enums';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const beneficiaries = await db().beneficiary.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
  });
  return { beneficiaries: beneficiaries.map(serializeBeneficiary) };
}, { csrf: false });

export const POST = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const body = await parseJsonBody<Record<string, unknown>>(req);
  const kind: BeneficiaryKind = body.kind === 'INTERNAL' ? 'INTERNAL' : 'EXTERNAL';
  const country = typeof body.country === 'string' && isCountryCode(body.country.toUpperCase())
    ? body.country.toUpperCase()
    : user.country;

  const { beneficiary, notice } = await createBeneficiary({
    user,
    kind,
    name: typeof body.name === 'string' ? body.name : '',
    bankName: typeof body.bankName === 'string' ? body.bankName : undefined,
    routingNumber: typeof body.routingNumber === 'string' ? body.routingNumber : undefined,
    accountNumber: typeof body.accountNumber === 'string' ? body.accountNumber : undefined,
    targetAccountId: typeof body.targetAccountId === 'string' ? body.targetAccountId : undefined,
    country,
    category: typeof body.category === 'string' ? body.category : undefined,
  });
  await auditLog({
    userId: user.id,
    action: 'BENEFICIARY_CREATED',
    entityType: 'Beneficiary',
    entityId: beneficiary.id,
    metadata: { kind: beneficiary.kind, status: beneficiary.status },
  });
  return { ok: true, beneficiary, notice };
});
