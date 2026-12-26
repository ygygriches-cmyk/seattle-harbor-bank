/**
 * One-time, explicitly simulated balance fixture for the active OWNER user.
 *
 * Creates or reuses the owner's empty checking account and posts:
 * $800,000 opening simulated allocation
 * + $100,000 across 9 simulated credits
 * - $250,000 across 11 simulated debits
 * = $650,000 closing simulated balance.
 *
 * Never runs on Vercel. Remote databases require
 * ALLOW_REMOTE_OWNER_SIMULATION=true. It refuses to modify a non-empty
 * checking account and never touches CUSTOMER accounts.
 */

import { loadEnvConfig } from '@next/env';
loadEnvConfig(process.cwd());

import { db } from '../src/lib/db';
import { createAccountTx } from '../src/lib/accounts';
import { ensureClearingLedger, postJournalTx } from '../src/lib/ledger';

const CREDITS = [100, 200, 5000, 10000, 50000, 25000, 8000, 700, 1000];
const DEBITS = [100, 200, 5000, 10000, 50000, 40000, 35000, 30000, 25000, 15000, 39700];
const OWNER_EMAIL = 'ygygriches@gmail.com';
const SIMULATED_ACCOUNT_NAME = 'Private Owner Checking (SIMULATED)';

async function main() {
  if (process.env.VERCEL === '1' || process.env.VERCEL_ENV) {
    throw new Error('This one-time owner simulation must never run on Vercel.');
  }

  const databaseUrl = process.env.DATABASE_URL || '';
  if (!databaseUrl) throw new Error('DATABASE_URL is not configured.');

  const isLocalDb = /127\.0\.0\.1|localhost|\[::1\]/i.test(databaseUrl);
  if (!isLocalDb && process.env.ALLOW_REMOTE_OWNER_SIMULATION !== 'true') {
    throw new Error(
      'Remote database blocked. Set ALLOW_REMOTE_OWNER_SIMULATION=true only after confirming the target database is correct and backed up.',
    );
  }

  const creditTotal = CREDITS.reduce((sum, amount) => sum + amount, 0);
  const debitTotal = DEBITS.reduce((sum, amount) => sum + amount, 0);
  if (CREDITS.length !== 9 || creditTotal !== 100000 || DEBITS.length !== 11 || debitTotal !== 250000) {
    throw new Error('Owner simulation amount invariant failed.');
  }

  const result = await db().$transaction(async (tx) => {
    const owners = await tx.user.findMany({
      where: {
        email: OWNER_EMAIL,
        role: 'OWNER',
        status: 'ACTIVE',
      },
      select: { id: true, email: true, fullName: true },
      take: 2,
    });

    if (owners.length !== 1) {
      throw new Error(`Expected exactly one active OWNER account for ygygriches@gmail.com; found ${owners.length}.`);
    }

    const owner = owners[0];
    // Never guess between the owner's existing checking accounts. Use only
    // this dedicated, explicitly simulated account; leave Personal Checking
    // and every other existing account untouched.
    const existing = await tx.account.findMany({
      where: {
        userId: owner.id,
        type: 'CHECKING',
        name: SIMULATED_ACCOUNT_NAME,
      },
      include: { ledgerAccount: true },
      orderBy: [{ openedAt: 'asc' }, { id: 'asc' }],
    });

    if (existing.length > 1) {
      throw new Error('More than one dedicated simulated OWNER checking account exists; refusing to continue.');
    }

    let account: Awaited<ReturnType<typeof createAccountTx>>;
    if (existing.length === 1) {
      const current = existing[0];
      if (!current.isSandbox) {
        throw new Error('The dedicated OWNER account is not marked simulated; no changes were made.');
      }
      const [lineCount, journalCount] = await Promise.all([
        tx.ledgerLine.count({ where: { ledgerAccountId: current.ledgerAccountId } }),
        tx.journalEntry.count({
          where: { lines: { some: { ledgerAccountId: current.ledgerAccountId } } },
        }),
      ]);

      if (current.ledgerAccount.balanceCents !== 0n || lineCount !== 0 || journalCount !== 0) {
        throw new Error(
          'The OWNER checking account is not empty. No changes were made; review it before adding a separate simulated account.',
        );
      }

      account = await tx.account.update({
        where: { id: current.id },
        data: { name: SIMULATED_ACCOUNT_NAME, isSandbox: true },
        include: { ledgerAccount: true },
      });
      await tx.ledgerAccount.update({
        where: { id: current.ledgerAccountId },
        data: { name: SIMULATED_ACCOUNT_NAME },
      });
    } else {
      account = await createAccountTx(
        {
          userId: owner.id,
          type: 'CHECKING',
          name: SIMULATED_ACCOUNT_NAME,
          isSandbox: true,
        },
        tx,
      );
    }

    const clearing = await ensureClearingLedger(tx);
    type Item = {
      side: 'credit' | 'debit';
      dollars: number;
      kind: 'OPENING_BALANCE' | 'DEPOSIT' | 'WITHDRAWAL' | 'BILL_PAYMENT' | 'CARD_PURCHASE' | 'EXTERNAL_TRANSFER';
      description: string;
    };

    const items: Item[] = [
      {
        side: 'credit',
        dollars: 800000,
        kind: 'OPENING_BALANCE',
        description: 'Opening simulated allocation',
      },
    ];

    for (let i = 0; i < 9; i += 1) {
      items.push({
        side: 'credit',
        dollars: CREDITS[i],
        kind: 'DEPOSIT',
        description: `Simulated credit ${String(i + 1).padStart(2, '0')}`,
      });
      const debitKind = (['CARD_PURCHASE', 'BILL_PAYMENT', 'WITHDRAWAL', 'EXTERNAL_TRANSFER'] as const)[i % 4];
      items.push({
        side: 'debit',
        dollars: DEBITS[i],
        kind: debitKind,
        description: `Simulated debit ${String(i + 1).padStart(2, '0')}`,
      });
    }

    for (let i = 9; i < DEBITS.length; i += 1) {
      items.push({
        side: 'debit',
        dollars: DEBITS[i],
        kind: (['CARD_PURCHASE', 'BILL_PAYMENT'] as const)[i % 2],
        description: `Simulated debit ${String(i + 1).padStart(2, '0')}`,
      });
    }

    if (items.length !== 21) throw new Error('Expected one opening allocation plus 20 transactions.');

    const baseTime = Date.now() - 52 * 24 * 60 * 60 * 1000;
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      const timestamp = new Date(baseTime + (i * 2.5 * 24 + (i % 7) * 0.13) * 60 * 60 * 1000);
      const amountCents = BigInt(item.dollars) * 100n;
      const memo = `[SIMULATED] ${item.description} — not real funds`;

      await postJournalTx(
        {
          kind: item.kind,
          description: memo,
          currency: 'USD',
          isSandbox: true,
          provider: 'owner-simulation',
          providerReference: `owner_sim_${owner.id}_${i + 1}`,
          metadata: {
            simulation: 'owner-private-account',
            nonRealFunds: true,
            sequence: i + 1,
          },
          isSandboxSimulatedTimestamp: timestamp,
          lines: item.side === 'credit'
            ? [
                { ledgerAccountId: clearing.id, direction: 'DEBIT', amountCents },
                { ledgerAccountId: account.ledgerAccountId, direction: 'CREDIT', amountCents, memo },
              ]
            : [
                { ledgerAccountId: account.ledgerAccountId, direction: 'DEBIT', amountCents, memo },
                { ledgerAccountId: clearing.id, direction: 'CREDIT', amountCents },
              ],
        },
        tx,
      );
    }

    const finalAccount = await tx.account.findUniqueOrThrow({
      where: { id: account.id },
      include: { ledgerAccount: true },
    });

    if (finalAccount.ledgerAccount.balanceCents !== 65000000n) {
      throw new Error('Final OWNER simulated balance was not $650,000.00; transaction rolled back.');
    }

    return {
      email: owner.email,
      accountLast4: finalAccount.accountNumber.slice(-4),
      balanceCents: finalAccount.ledgerAccount.balanceCents.toString(),
      openingAndTransactionCount: items.length,
      credits: CREDITS.length,
      debits: DEBITS.length,
    };
  }, { timeout: 120000 });

  console.log('OWNER SIMULATION CREATED — NOT REAL MONEY');
  console.log(JSON.stringify(result, null, 2));
}

main()
  .catch((error) => {
    console.error('Owner simulation failed:', error?.message || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db().$disconnect();
  });
