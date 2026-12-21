import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  lockAndResetDb,
  unlockTestDb,
  db,
  jsonRequest,
  bodyJson,
} from './helpers';
import { createSandboxExplorer } from '../src/lib/sandbox';
import { createExternalPayment } from '../src/lib/payments';
import { reconcileLedgerAccount } from '../src/lib/ledger';
import { POST as bankingWebhookPost } from '../src/app/api/webhooks/banking/route';

before(async () => {
  await lockAndResetDb();
});

after(async () => {
  await unlockTestDb();
});

function sign(rawBody: string, timestampSec: number, secret = process.env.BANKING_PROVIDER_WEBHOOK_SECRET!): string {
  return crypto.createHmac('sha256', secret).update(`${timestampSec}.${rawBody}`).digest('hex');
}

test('sandbox external payments stay PENDING_PROVIDER with an active hold and zero journal entries until a valid signed webhook settles them', async () => {
  const { user } = await createSandboxExplorer({ language: 'en', country: 'US' });
  const checking = await db().account.findFirstOrThrow({ where: { userId: user.id, type: 'CHECKING' }, include: { ledgerAccount: true } });
  const externalBen = await db().beneficiary.findFirstOrThrow({ where: { userId: user.id, kind: 'EXTERNAL', category: 'BILLER' } });

  const startLedger = checking.ledgerAccount.balanceCents;
  assert.equal(startLedger, 80_000_000n);

  const order = await createExternalPayment({
    user,
    kind: 'EXTERNAL_TRANSFER',
    accountId: checking.id,
    amountCents: 125_00n, // $125.00
    beneficiaryId: externalBen.id,
    memo: 'Pending settlement check',
    idempotencyKey: 'sandbox-pay-pending-test-1',
  });

  assert.equal(order.status, 'PENDING_PROVIDER');
  assert.equal(order.isSandbox, true);
  assert.ok(order.providerReference);

  const holds = await db().hold.findMany({ where: { paymentOrderId: order.id, status: 'ACTIVE' } });
  assert.equal(holds.length, 1);
  assert.equal(holds[0].amountCents, 125_00n);
  assert.equal(await db().ledgerLine.count({ where: { ledgerAccountId: checking.ledgerAccountId } }), 21);
  assert.equal((await db().ledgerAccount.findUniqueOrThrow({ where: { id: checking.ledgerAccountId } })).balanceCents, startLedger);

  // Replaying identical creation parameters is idempotent (no second hold).
  const dup = await createExternalPayment({
    user,
    kind: 'EXTERNAL_TRANSFER',
    accountId: checking.id,
    amountCents: 125_00n,
    beneficiaryId: externalBen.id,
    idempotencyKey: 'sandbox-pay-pending-test-1',
  });
  assert.equal(dup.id, order.id);
  assert.equal(dup.justSubmitted, false);
  assert.equal(await db().hold.count({ where: { paymentOrderId: order.id } }), 1);

  // Idempotency conflict on changed amount is rejected with 409.
  await assert.rejects(
    createExternalPayment({
      user,
      kind: 'EXTERNAL_TRANSFER',
      accountId: checking.id,
      amountCents: 999_00n,
      beneficiaryId: externalBen.id,
      idempotencyKey: 'sandbox-pay-pending-test-1',
    }),
    /different details|IDEMPOTENCY_CONFLICT/i,
  );

  // Tampered / bad signature is rejected via real route handler, order stays pending.
  const badPayload = JSON.stringify({ id: `evt_bad_${Date.now()}`, type: 'payment.settled', orderId: order.id });
  const ts = Math.floor(Date.now() / 1000);
  const badRes = await bankingWebhookPost(
    jsonRequest('/api/webhooks/banking', 'POST', undefined, {
      rawBody: badPayload,
      headers: { 'x-shb-signature': sign(badPayload, ts, 'wrong-secret'), 'x-shb-timestamp': String(ts) },
    }),
  );
  assert.equal(badRes.status, 401);
  assert.equal((await db().paymentOrder.findUniqueOrThrow({ where: { id: order.id } })).status, 'PENDING_PROVIDER');

  // Signed settlement webhook succeeds and posts exactly one balanced journal, capturing the hold.
  const payload = JSON.stringify({ id: `evt_settle_${order.id.slice(-8)}`, type: 'payment.settled', orderId: order.id });
  const res = await bankingWebhookPost(
    jsonRequest('/api/webhooks/banking', 'POST', undefined, {
      rawBody: payload,
      headers: { 'x-shb-signature': `sha256=${sign(payload, ts)}`, 'x-shb-timestamp': String(ts) },
    }),
  );
  assert.equal(res.status, 200);
  await bodyJson(res);

  const settled = await db().paymentOrder.findUniqueOrThrow({ where: { id: order.id } });
  assert.equal(settled.status, 'SETTLED');
  assert.ok(settled.journalEntryId);
  assert.ok(settled.settledAt);

  const lines = await db().ledgerLine.findMany({ where: { journalEntryId: settled.journalEntryId! } });
  assert.equal(lines.length, 2);
  const deb = lines.filter((l) => l.direction === 'DEBIT').reduce((s, l) => s + l.amountCents, 0n);
  const cred = lines.filter((l) => l.direction === 'CREDIT').reduce((s, l) => s + l.amountCents, 0n);
  assert.equal(deb, cred);
  assert.equal(deb, 125_00n);
  assert.equal((await db().hold.findFirstOrThrow({ where: { paymentOrderId: order.id } })).status, 'CAPTURED');
  assert.equal(
    (await db().ledgerAccount.findUniqueOrThrow({ where: { id: checking.ledgerAccountId } })).balanceCents,
    startLedger - 125_00n,
  );

  // Replay of the exact webhook body does not double-post the journal.
  const replay = await bankingWebhookPost(
    jsonRequest('/api/webhooks/banking', 'POST', undefined, {
      rawBody: payload,
      headers: { 'x-shb-signature': `sha256=${sign(payload, ts)}`, 'x-shb-timestamp': String(ts) },
    }),
  );
  assert.equal(replay.status, 200);
  assert.equal(await db().ledgerLine.count({ where: { journalEntryId: settled.journalEntryId! } }), 2);
  assert.equal(
    (await db().ledgerAccount.findUniqueOrThrow({ where: { id: checking.ledgerAccountId } })).balanceCents,
    startLedger - 125_00n,
  );

  // New payment where provider reports failure -> FAILED + hold RELEASED + NO journal + balance restored.
  const failOrder = await createExternalPayment({
    user,
    kind: 'BILL_PAYMENT',
    accountId: checking.id,
    amountCents: 250_00n,
    beneficiaryId: externalBen.id,
    idempotencyKey: 'sandbox-pay-fail-test-1',
  });
  assert.equal(failOrder.status, 'PENDING_PROVIDER');
  const balAfterHold = await db().ledgerAccount.findUniqueOrThrow({ where: { id: checking.ledgerAccountId } });
  assert.equal(balAfterHold.balanceCents, startLedger - 125_00n); // holds do not change current ledger balance

  const failPayload = JSON.stringify({
    id: `evt_fail_${failOrder.id.slice(-8)}`,
    type: 'payment.failed',
    orderId: failOrder.id,
    reasonCode: 'PROVIDER_DECLINED',
  });
  const failRes = await bankingWebhookPost(
    jsonRequest('/api/webhooks/banking', 'POST', undefined, {
      rawBody: failPayload,
      headers: { 'x-shb-signature': sign(failPayload, ts), 'x-shb-timestamp': String(ts) },
    }),
  );
  assert.equal(failRes.status, 200);
  const failedOrder = await db().paymentOrder.findUniqueOrThrow({ where: { id: failOrder.id } });
  assert.equal(failedOrder.status, 'FAILED');
  assert.equal(failedOrder.journalEntryId, null);
  assert.equal((await db().hold.findFirstOrThrow({ where: { paymentOrderId: failOrder.id } })).status, 'RELEASED');
  assert.equal(await db().hold.count({ where: { paymentOrderId: failOrder.id, status: 'ACTIVE' } }), 0);

  // After capture of $125 and release of the failed $250 hold, ledger reconciles cleanly.
  assert.equal((await reconcileLedgerAccount(checking.ledgerAccountId)).reconciled, true);
});
