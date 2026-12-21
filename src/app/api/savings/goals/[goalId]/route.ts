import { db } from '@/lib/db';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireAuth, auditLog } from '@/lib/auth';
import { ApiError } from '@/lib/errors';
import { goalsResponse } from '@/lib/savings-goals';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const PATCH = apiRoute(async (req, ctx) => {
  const { user } = await requireAuth(req);
  const { goalId } = await (ctx as { params: Promise<{ goalId: string }> }).params;
  const goal = await db().savingsGoal.findFirst({ where: { id: goalId, userId: user.id } });
  if (!goal) throw new ApiError(404, 'GOAL_NOT_FOUND');
  const body = await parseJsonBody<{ name?: unknown; targetAmount?: unknown }>(req);
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : goal.name;
  if (name.length < 2) throw new ApiError(400, 'INVALID_GOAL_NAME');
  const m = typeof body.targetAmount === 'string' || typeof body.targetAmount === 'number'
    ? String(body.targetAmount).match(/^(\d+)(\.\d{1,2})?$/)
    : null;
  const targetCents = m ? BigInt(m[1]) * 100n + BigInt((m[2] || '').replace('.', '').padEnd(2, '0')) : goal.targetCents;
  if (targetCents <= 0n) throw new ApiError(400, 'INVALID_AMOUNT');
  await db().savingsGoal.update({ where: { id: goal.id }, data: { name, targetCents } });
  await auditLog({ userId: user.id, action: 'SAVINGS_GOAL_UPDATED', entityType: 'SavingsGoal', entityId: goal.id });
  return { ok: true, goals: await goalsResponse(user.id) };
});

export const DELETE = apiRoute(async (req, ctx) => {
  const { user } = await requireAuth(req);
  const { goalId } = await (ctx as { params: Promise<{ goalId: string }> }).params;
  const goal = await db().savingsGoal.findFirst({ where: { id: goalId, userId: user.id } });
  if (!goal) throw new ApiError(404, 'GOAL_NOT_FOUND');
  await db().savingsGoal.delete({ where: { id: goal.id } });
  await auditLog({ userId: user.id, action: 'SAVINGS_GOAL_DELETED', entityType: 'SavingsGoal', entityId: goal.id });
  return { ok: true, goals: await goalsResponse(user.id) };
});
