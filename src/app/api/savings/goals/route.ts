import { db } from '@/lib/db';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { goalsResponse } from '@/lib/savings-goals';
import { requireAuth, auditLog } from '@/lib/auth';
import { ApiError } from '@/lib/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  return { goals: await goalsResponse(user.id) };
}, { csrf: false });

export const POST = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const body = await parseJsonBody<{ name?: unknown; accountId?: unknown; targetAmount?: unknown; targetDate?: unknown }>(req);
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
  const accountId = typeof body.accountId === 'string' ? body.accountId : '';
  const match = typeof body.targetAmount === 'string' || typeof body.targetAmount === 'number'
    ? String(body.targetAmount).match(/^(\d+)(\.\d{1,2})?$/)
    : null;
  const targetCents = match ? BigInt(match[1]) * 100n + BigInt((match[2] || '').replace('.', '').padEnd(2, '0')) : null;
  if (name.length < 2) throw new ApiError(400, 'INVALID_GOAL_NAME');
  if (!targetCents || targetCents <= 0n || targetCents > 100_000_000_00n) throw new ApiError(400, 'INVALID_AMOUNT');
  const account = await db().account.findFirst({ where: { id: accountId, userId: user.id, type: 'SAVINGS' } });
  if (!account) throw new ApiError(400, 'SAVINGS_ACCOUNT_REQUIRED');

  const targetDate = typeof body.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.targetDate)
    ? new Date(`${body.targetDate}T00:00:00.000Z`)
    : null;
  const goal = await db().savingsGoal.create({
    data: { userId: user.id, accountId: account.id, name, targetCents, targetDate },
  });
  await auditLog({ userId: user.id, action: 'SAVINGS_GOAL_CREATED', entityType: 'SavingsGoal', entityId: goal.id });
  return { ok: true, goalId: goal.id, goals: await goalsResponse(user.id) };
});
