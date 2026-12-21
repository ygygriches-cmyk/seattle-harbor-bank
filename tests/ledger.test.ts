import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  lockAndResetDb,
  unlockTestDb,
  db,
  createRealUser,
  createCustomerAccount,
} from './helpers';
import { createExternalPayment } from '../src/lib/payments';
import { postJournalTx, ensureClearingLedger, reconcileLedgerAccount } from '../src/lib/ledger';
import { executeInternalTransfer } from '../src/lib/transfers';
import { ApiError } from '../src/lib/errors';

before(async () => {
  await lockAndResetDb();
});

after(async () => {
  await unlockTestDb();
});

test('real customer accounts open at exactly $0.00 with zero ledger postings and never receive fabricated funds', async () => {
  const user = await createRealUser();
  const checking = await createCustomerAccount({ userId: user.id, type: 'CHECKING', name: 'Everyday Checking' });
  const savings = await createCustomerAccount({ userId: user.id, type: 'SAVINGS', name: 'Rainy Day' });

  assert.equal(checking.isSandbox, false);
  assert.equal(checking.currency, 'USD');
  assert.equal(checking.ledgerAccount.balanceCents, 0n);
  assert.equal(savings.ledgerAccount.balanceCents, 0n);
  assert.equal(checking.accountNumber.length >= 8, true);
  assert.notEqual(checking.accountNumber, savings.accountNumber);

  const lines = await db().ledgerLine.count({ where: { ledgerAccountId: checking.ledgerAccountId } });
  assert.equal(lines, 0);

  const reconcile = await reconcileLedgerAccount(checking.ledgerAccountId);
  assert.equal(reconcile.cachedBalanceCents, 0n);
  assert.equal(reconcile.reconciled, true);
});

test('live external payment without configured banking provider fails closed with 503 and creates no hold or journal', async () => {
  const user = await createRealUser();
  const acct = await createCustomerAccount({ userId: user.id, type: 'CHECKING', name: 'Checking' });
  const ben = await db().beneficiary.create({
    data: {
      userId: user.id,
      kind: 'EXTERNAL',
      category: 'RECIPIENT',
      name: 'Payee Ltd',
      bankName: 'External Bank',
      routingNumber: '021000021',
      accountNumberEncrypted: 'v1.fake',
      accountLast4: '1234',
      country: 'US',
      status: 'VERIFIED',
      verifiedAt: new Date(),
      isSandbox: false,
    },
  });

  await assert.rejects(
    createExternalPayment({
      user,
      kind: 'EXTERNAL_TRANSFER',
      accountId: acct.id,
      amountCents: 5000n,
      beneficiaryId: ben.id,
      idempotencyKey: 'no-provider-hold-test-001',
    }),
    (err: unknown) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.status, 503);
      assert.equal(err.code, 'BANKING_PROVIDER_NOT_CONFIGURED');
      return true;
    },
  );

  assert.equal(await db().hold.count({ where: { accountId: acct.id } }), 0);
  assert.equal(await db().paymentOrder.count({ where: { userId: user.id } }), 0);
  assert.equal((await db().ledgerAccount.findUniqueOrThrow({ where: { id: acct.ledgerAccountId } })).balanceCents, 0n);
});

test('double-entry postings balance, update ledger balances, reconcile, and internal transfers are idempotent and atomic', async () => {
  const user = await createRealUser();
  const a = await createCustomerAccount({ userId: user.id, type: 'CHECKING', name: 'Checking A' });
  const b = await createCustomerAccount({ userId: user.id, type: 'SAVINGS', name: 'Savings B' });

  // Unbalanced journals are rejected at the service layer.
  await assert.rejects(
    db().$transaction((tx) =>
      postJournalTx(
        {
          kind: 'DEPOSIT',
          description: 'Unbalanced test',
          lines: [
            { ledgerAccountId: a.ledgerAccountId, direction: 'CREDIT', amountCents: 1000n },
            { ledgerAccountId: b.ledgerAccountId, direction: 'DEBIT', amountCents: 500n },
          ],
        },
        tx,
      ),
    ),
    (err: unknown) => err instanceof ApiError && err.code === 'UNBALANCED_JOURNAL',
  );

  // Simulate a confirmed external deposit via a balanced journal with the clearing account.
  const clearing = await db().$transaction((tx) => ensureClearingLedger(tx));
  await db().$transaction((tx) =>
    postJournalTx(
      {
        kind: 'DEPOSIT',
        description: 'Confirmed test credit',
        provider: 'test-harness',
        providerReference: 'test-credit-seed-a',
        lines: [
          { ledgerAccountId: clearing.id, direction: 'DEBIT', amountCents: 100_000n },
          { ledgerAccountId: a.ledgerAccountId, direction: 'CREDIT', amountCents: 100_000n },
        ],
      },
      tx,
    ),
  );
  assert.equal((await db().ledgerAccount.findUniqueOrThrow({ where: { id: a.ledgerAccountId } })).balanceCents, 100_000n);

  // Ownership: trying to transfer from another user's account is rejected.
  const stranger = await createRealUser();
  await assert.rejects(
    executeInternalTransfer({
      user: stranger,
      fromAccountId: a.id,
      toAccountId: b.id,
      amountCents: 5000n,
      idempotencyKey: 'ownership-isolation-001',
    }),
    (err: unknown) => err instanceof ApiError && err.code === 'ACCOUNT_NOT_FOUND',
  );

  const transferArgs = {
    user,
    fromAccountId: a.id,
    toAccountId: b.id,
    amountCents: 25_000n,
    memo: 'Rent allocation',
    idempotencyKey: 'internal-transfer-key-0001',
  };
  const r1 = await executeInternalTransfer(transferArgs);
  assert.equal(r1.duplicate, false);
  const r2 = await executeInternalTransfer(transferArgs);
  assert.equal(r2.duplicate, true);
  assert.equal(r1.journal.id, r2.journal.id);

  const ledA = await db().ledgerAccount.findUniqueOrThrow({ where: { id: a.ledgerAccountId } });
  const ledB = await db().ledgerAccount.findUniqueOrThrow({ where: { id: b.ledgerAccountId } });
  assert.equal(ledA.balanceCents, 75_000n);
  assert.equal(ledB.balanceCents, 25_000n);

  // Insufficient funds rolls back cleanly and never overdraws non-system accounts.
  await assert.rejects(
    executeInternalTransfer({
      user,
      fromAccountId: b.id,
      toAccountId: a.id,
      amountCents: 99_999_999n,
      idempotencyKey: 'insufficient-funds-key-1',
    }),
    (err: unknown) => err instanceof ApiError && err.code === 'INSUFFICIENT_FUNDS',
  );
  assert.equal((await db().ledgerAccount.findUniqueOrThrow({ where: { id: b.ledgerAccountId } })).balanceCents, 25_000n);

  assert.equal((await reconcileLedgerAccount(a.ledgerAccountId)).reconciled, true);
});

test('PostgreSQL triggers enforce journal & ledger-line immutability, balance on completion, and append-only audit logs', async () => {
  const user = await createRealUser();
  const acct = await createCustomerAccount({ userId: user.id, type: 'CHECKING', name: 'Trigger Checking' });
  const clearing = await db().$transaction((tx) => ensureClearingLedger(tx));

  const journal = await db().$transaction((tx) =>
    postJournalTx(
      {
        kind: 'DEPOSIT',
        description: 'Immutable journal test',
        lines: [
          { ledgerAccountId: clearing.id, direction: 'DEBIT', amountCents: 4200n },
          { ledgerAccountId: acct.ledgerAccountId, direction: 'CREDIT', amountCents: 4200n },
        ],
      },
      tx,
    ),
  );

  await assert.rejects(
    db().journalEntry.delete({ where: { id: journal.id } }),
    /cannot be deleted|immutable/i,
  );
  await assert.rejects(
    db().journalEntry.update({ where: { id: journal.id }, data: { description: 'Tampered description' } }),
    /cannot be modified|immutable/i,
  );
  const existingLine = journal.lines[0];
  await assert.rejects(
    db().ledgerLine.update({ where: { id: existingLine.id }, data: { amountCents: 1n } }),
    /append-only and immutable/i,
  );
  await assert.rejects(
    db().ledgerLine.delete({ where: { id: existingLine.id } }),
    /append-only and immutable/i,
  );
  await assert.rejects(
    db().ledgerLine.create({
      data: {
        journalEntryId: journal.id,
        ledgerAccountId: acct.ledgerAccountId,
        direction: 'CREDIT',
        amountCents: 100n,
        runningBalanceCents: 100n,
      },
    }),
    /only be added while a journal entry is pending/i,
  );

  // Build an unbalanced PENDING journal directly and verify the DB trigger refuses completion.
  const pending = await db().journalEntry.create({
    data: {
      reference: `UNBAL-${Date.now()}`,
      kind: 'DEPOSIT',
      status: 'PENDING',
      description: 'Unbalanced pending journal',
      currency: 'USD',
      isSandbox: false,
    },
  });
  await db().ledgerLine.create({
    data: { journalEntryId: pending.id, ledgerAccountId: clearing.id, direction: 'DEBIT', amountCents: 500n, runningBalanceCents: 0n },
  });
  await db().ledgerLine.create({
    data: { journalEntryId: pending.id, ledgerAccountId: acct.ledgerAccountId, direction: 'CREDIT', amountCents: 300n, runningBalanceCents: 0n },
  });
  await assert.rejects(
    db().$executeRawUnsafe(`UPDATE "JournalEntry" SET "status" = 'COMPLETED', "postedAt" = NOW() WHERE "id" = $1`, pending.id),
    /Cannot complete an unbalanced journal entry/i,
  );

  // Audit logs are append-only.
  const audit = await db().auditLog.create({
    data: { userId: user.id, action: 'TEST_EVENT', entityType: 'User', entityId: user.id },
  });
  await assert.rejects(
    db().auditLog.update({ where: { id: audit.id }, data: { action: 'HACKED' } }),
    /append-only/i,
  );
  await assert.rejects(db().auditLog.delete({ where: { id: audit.id } }), /append-only/i);
});
