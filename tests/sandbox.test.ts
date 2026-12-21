import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { lockAndResetDb, unlockTestDb, truncateAll, db, createRealUser, createCustomerAccount } from './helpers';
import { createSandboxExplorer } from '../src/lib/sandbox';
import { isSandboxAllowed } from '../src/lib/provider-config';
import { ApiError } from '../src/lib/errors';
import { decryptField } from '../src/lib/crypto';
import { revealCardDetails } from '../src/lib/providers/cards';

before(async () => {
  await lockAndResetDb();
});

beforeEach(async () => {
  process.env.ALLOW_SANDBOX_PROVIDER = 'true';
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  await truncateAll();
});

after(async () => {
  await unlockTestDb();
});

test('sandbox is blocked when ALLOW_SANDBOX_PROVIDER is not "true" or VERCEL === "1"', async () => {
  process.env.ALLOW_SANDBOX_PROVIDER = 'false';
  assert.equal(isSandboxAllowed(), false);
  await assert.rejects(
    createSandboxExplorer({}),
    (err: unknown) => err instanceof ApiError && err.code === 'SANDBOX_DISABLED',
  );

  process.env.ALLOW_SANDBOX_PROVIDER = 'true';
  process.env.VERCEL = '1';
  assert.equal(isSandboxAllowed(), false);
  await assert.rejects(
    createSandboxExplorer({}),
    (err: unknown) => err instanceof ApiError && err.code === 'SANDBOX_DISABLED',
  );
  assert.equal(await db().user.count({ where: { isSandbox: true } }), 0);

  delete process.env.VERCEL;
  assert.equal(isSandboxAllowed(), true);
});

test('sandbox explorer holds exactly $800,000.00 simulated funds with 21 entries (9 credits, 12 debits) and non-working test cards only', async () => {
  const real = await createRealUser();
  const realChecking = await createCustomerAccount({ userId: real.id, type: 'CHECKING', name: 'Real Checking' });
  assert.equal(realChecking.ledgerAccount.balanceCents, 0n);
  assert.equal(realChecking.isSandbox, false);

  const created = await createSandboxExplorer({ language: 'fr', country: 'CA' });
  const { user } = created;
  assert.equal(user.isSandbox, true);
  assert.equal(user.language, 'fr');
  assert.equal(user.country, 'CA');

  // Real user's account was never touched and stays completely separate.
  const realAfter = await db().ledgerAccount.findUniqueOrThrow({ where: { id: realChecking.ledgerAccountId } });
  assert.equal(realAfter.balanceCents, 0n);

  const checking = await db().account.findFirstOrThrow({
    where: { userId: user.id, type: 'CHECKING' },
    include: { ledgerAccount: true },
  });
  assert.equal(checking.isSandbox, true);
  assert.equal(checking.ledgerAccount.balanceCents, 80_000_000n); // $800,000.00

  const allLines = await db().ledgerLine.findMany({
    where: { ledgerAccountId: checking.ledgerAccountId },
    include: { journalEntry: true },
  });
  const checkingJournals = await db().journalEntry.count({
    where: { lines: { some: { ledgerAccountId: checking.ledgerAccountId } } },
  });
  const credits = allLines.filter((l) => l.direction === 'CREDIT');
  const debits = allLines.filter((l) => l.direction === 'DEBIT');
  const creditSum = credits.reduce((s, l) => s + l.amountCents, 0n);
  const debitSum = debits.reduce((s, l) => s + l.amountCents, 0n);

  assert.equal(checkingJournals, 21);
  assert.equal(allLines.length, 21);
  assert.equal(credits.length, 9);
  assert.equal(debits.length, 12);
  assert.equal(creditSum, 81_000_000n); // $800k opening + $10k simulated credits
  assert.equal(debitSum, 1_000_000n); // $10k simulated debits
  assert.equal(creditSum - debitSum, 80_000_000n);
  for (const l of allLines) {
    assert.equal(l.journalEntry.isSandbox, true);
    assert.equal(l.journalEntry.status, 'COMPLETED');
  }

  // Savings account on sandbox starts at $0 (not $800,000).
  const sav = await db().account.findFirstOrThrow({ where: { userId: user.id, type: 'SAVINGS' }, include: { ledgerAccount: true } });
  assert.equal(sav.ledgerAccount.balanceCents, 0n);

  // Two cards exist, both clearly Sandbox test fixtures (never live-branded cards).
  const cards = await db().card.findMany({ where: { userId: user.id } });
  assert.equal(cards.length, 2);
  assert.deepEqual(cards.map((c) => c.type).sort(), ['PHYSICAL', 'VIRTUAL']);
  for (const card of cards) {
    assert.equal(card.isSandbox, true);
    assert.equal(card.brand, 'Sandbox');
    assert.equal(card.status, 'ACTIVE');
    assert.ok(card.sandboxDetailsEnc && card.sandboxDetailsEnc.startsWith('v1.'));
    assert.ok(!card.sandboxDetailsEnc.includes('cvv'));

    const revealed = await revealCardDetails({
      isSandbox: card.isSandbox,
      providerCardId: card.providerCardId,
      sandboxDetailsEnc: card.sandboxDetailsEnc,
    });
    assert.equal(revealed.isSandbox, true);
    assert.match(revealed.cardNumber.replace(/\D/g, ''), /^\d{12,19}$/);
    assert.ok(revealed.cvv.length >= 3);
    assert.match(revealed.notice, /not an issued payment card/i);

    const parsed = JSON.parse(decryptField(card.sandboxDetailsEnc!)) as { cvv: string };
    assert.equal(parsed.cvv, '123');
  }
});
