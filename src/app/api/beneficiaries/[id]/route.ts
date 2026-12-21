import { db } from '@/lib/db';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireAuth, auditLog } from '@/lib/auth';
import { ApiError } from '@/lib/errors';
import { serializeBeneficiary } from '@/lib/beneficiaries';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const PATCH = apiRoute(async (req, ctx) => {
  const { user } = await requireAuth(req);
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const existing = await db().beneficiary.findFirst({ where: { id, userId: user.id } });
  if (!existing) throw new ApiError(404, 'BENEFICIARY_NOT_FOUND');
  const body = await parseJsonBody<{ name?: unknown; category?: unknown }>(req);

  const name = typeof body.name === 'string' ? body.name.trim() : existing.name;
  if (name.length < 2 || name.length > 120) throw new ApiError(400, 'INVALID_NAME');
  const category = typeof body.category === 'string' && ['RECIPIENT', 'BILLER', 'FUNDING_SOURCE'].includes(body.category)
    ? body.category
    : existing.category;
  const updated = await db().beneficiary.update({ where: { id: existing.id }, data: { name, category } });
  await auditLog({ userId: user.id, action: 'BENEFICIARY_UPDATED', entityType: 'Beneficiary', entityId: existing.id });
  return { ok: true, beneficiary: serializeBeneficiary(updated) };
});

export const DELETE = apiRoute(async (req, ctx) => {
  const { user } = await requireAuth(req);
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const existing = await db().beneficiary.findFirst({ where: { id, userId: user.id } });
  if (!existing) throw new ApiError(404, 'BENEFICIARY_NOT_FOUND');
  const updated = await db().beneficiary.update({
    where: { id: existing.id },
    data: { status: 'ARCHIVED' },
  });
  await auditLog({ userId: user.id, action: 'BENEFICIARY_ARCHIVED', entityType: 'Beneficiary', entityId: existing.id });
  return { ok: true, beneficiary: serializeBeneficiary(updated) };
});
