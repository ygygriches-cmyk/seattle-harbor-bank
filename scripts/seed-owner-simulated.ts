
/**
 * One-time simulated OWNER fixture for two named checking accounts.
 *
 * Opening allocations: $800,000
 * Credits:             $100,000
 * Debits:              $250,000
 * Combined closing:    $650,000
 * Each account closes at $325,000.
 *
 * Never runs on Vercel.
 * Remote database use requires explicit opt-in.
 * Refuses to modify accounts that already contain ledger history.
 */
import { loadEnvConfig } from '@next/env';
loadEnvConfig(process.cwd());

import { db } from '../src/lib/db';
import { ensureClearingLedger, postJournalTx } from '../src/lib/ledger';

const OWNER_EMAIL = 'ygygriches@gmail.com';
const ACCOUNT_NAMES = ['Personal Checking', 'Davis'] as const;
const OPENING_EACH_DOLLARS = 400000;

const CREDITS = [
  { account: 'Personal Checking', dollars: 50000 },
  { account: 'Davis', dollars: 25000 },
  { account: 'Davis', dollars: 10000 },
  { account: 'Davis', dollars: 8000 },
  { account: 'Davis', dollars: 5000 },
  { account: 'Davis', dollars: 1000 },
  { account: 'Davis', dollars: 700 },
  { account: 'Davis', dollars: 200 },
  { account: 'Davis', dollars: 100 },
] as const;

const DEBITS = [
  { account: 'Personal Checking', dollars: 50000 },
  { account: 'Personal Checking', dollars: 40000 },
  { account: 'Personal Checking', dollars: 30000 },
  { account: 'Personal Checking', dollars: 5000 },
  { account: 'Davis', dollars: 39700 },
  { account: 'Davis', dollars: 35000 },
  { account: 'Davis', dollars: 25000 },
  { account: 'Davis', dollars: 15000 },
  { account: 'Davis', dollars: 10000 },
  { account: 'Davis', dollars: 200 },
  { account: 'Davis', dollars: 100 },
] as const;

type TxItem = {
  account: typeof ACCOUNT_NAMES[number];
  side: 'credit' | 'debit';
  dollars: number;
  kind:
    | 'DEPOSIT'
    | 'WITHDRAWAL'
    | 'BILL_PAYMENT'
    | 'CARD_PURCHASE'
    | 'EXTERNAL_TRANSFER';
  description: string;
};

async function main() {
  if (process.env.VERCEL === '1' || process.env.VERCEL_ENV) {
    throw new Error('This owner simulation must never run on Vercel.');
  }

  const databaseUrl = process.env.DATABASE_URL || '';

  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not configured.');
  }

  const isLocalDb = /127\.0\.0\.1|localhost|\[::1\]/i.test(databaseUrl);

  if (
    !isLocalDb &&
    process.env.ALLOW_REMOTE_OWNER_SIMULATION !== 'true'
  ) {
    throw new Error(
      'Remote database blocked; explicit backup-database opt-in is required.'
    );
  }

  const creditTotal = CREDITS.reduce(
    (sum, item) => sum + item.dollars,
    0
  );

  const debitTotal = DEBITS.reduce(
    (sum, item) => sum + item.dollars,
    0
  );

  const personalCredits = CREDITS
    .filter((item) => item.account === 'Personal Checking')
    .reduce((sum, item) => sum + item.dollars, 0);

  const davisCredits = CREDITS
    .filter((item) => item.account === 'Davis')
    .reduce((sum, item) => sum + item.dollars, 0);

  const personalDebits = DEBITS
    .filter((item) => item.account === 'Personal Checking')
    .reduce((sum, item) => sum + item.dollars, 0);

  const davisDebits = DEBITS
    .filter((item) => item.account === 'Davis')
    .reduce((sum, item) => sum + item.dollars, 0);

  if (
    CREDITS.length !== 9 ||
    creditTotal !== 100000 ||
    DEBITS.length !== 11 ||
    debitTotal !== 250000 ||
    personalCredits !== 50000 ||
    davisCredits !== 50000 ||
    personalDebits !== 125000 ||
    davisDebits !== 125000
  ) {
    throw new Error('Simulation allocation totals failed validation.');
  }

  const result = await db().$transaction(async (tx) => {
    const owners = await tx.user.findMany({
      where: {
        email: OWNER_EMAIL,
        role: 'OWNER',
        status: 'ACTIVE',
      },
      select: {
        id: true,
        email: true,
      },
      take: 2,
    });

    if (owners.length !== 1) {
      throw new Error(
        `Expected exactly one active OWNER for ${OWNER_EMAIL}; found ${owners.length}.`
      );
    }

    const owner = owners[0];

    const accounts = await tx.account.findMany({
      where: {
        userId: owner.id,
        type: 'CHECKING',
        name: { in: [...ACCOUNT_NAMES] },
      },
      include: { ledgerAccount: true },
    });

    if (
      accounts.length !== 2 ||
      ACCOUNT_NAMES.some(
        (name) => accounts.filter((account) => account.name === name).length !== 1
      )
    ) {
      throw new Error(
        'Could not identify exactly one Personal Checking and one Davis checking account; no changes made.'
      );
    }

    for (const account of accounts) {
      const [lineCount, journalCount] = await Promise.all([
        tx.ledgerLine.count({
          where: { ledgerAccountId: account.ledgerAccountId },
        }),
        tx.journalEntry.count({
          where: {
            lines: {
              some: { ledgerAccountId: account.ledgerAccountId },
            },
          },
        }),
      ]);

      if (
        account.ledgerAccount.balanceCents !== 0n ||
        lineCount !== 0 ||
        journalCount !== 0
      ) {
        throw new Error(
          `${account.name} is not empty; no account or ledger data was changed.`
        );
      }
    }

    const accountByName = new Map(
      accounts.map((account) => [account.name, account])
    );

    for (const account of accounts) {
      await tx.account.update({
        where: { id: account.id },
        data: { isSandbox: false },
      });
    }

    const clearing = await ensureClearingLedger(tx);
    const baseTime = Date.now() - 52 * 24 * 60 * 60 * 1000;

    // Two opening allocations.
    for (let index = 0; index < ACCOUNT_NAMES.length; index += 1) {
      const name = ACCOUNT_NAMES[index];
      const account = accountByName.get(name);

      if (!account) {
        throw new Error(`Account not found: ${name}`);
      }

      const amountCents = BigInt(OPENING_EACH_DOLLARS) * 100n;
      const memo = `Opening allocation for ${name}`;

      await postJournalTx({
        kind: 'OPENING_BALANCE',
        description: Opening Balance,
        currency: 'USD',
        isSandbox: false,
        provider: 'seattle-harbor-bank',
        providerReference: `owner_sim_${owner.id}_opening_${index + 1}`,
        metadata: {
          simulation: 'owner-private-account',
          nonRealFunds: false,
          accountName: name,
        },
        isSandboxSimulatedTimestamp: new Date(
          baseTime + index * 60000
        ),
        lines: [
          {
            ledgerAccountId: clearing.id,
            direction: 'DEBIT',
            amountCents,
          },
          {
            ledgerAccountId: account.ledgerAccountId,
            direction: 'CREDIT',
            amountCents,
            memo,
          },
        ],
      }, tx);
    }

    // Build the 20 transaction items.
    const items: TxItem[] = [
      ...CREDITS.map((item, index): TxItem => ({
        ...item,
        side: 'credit',
        kind: 'DEPOSIT',
        description: `Credit ${String(index + 1).padStart(2, '0')}`,
      })),

      ...DEBITS.map((item, index): TxItem => ({
        ...item,
        side: 'debit',
        kind: (
          [
            'CARD_PURCHASE',
            'BILL_PAYMENT',
            'WITHDRAWAL',
            'EXTERNAL_TRANSFER',
          ] as const
        )[index % 4],
        description: `Debit ${String(index + 1).padStart(2, '0')}`,
      })),
    ];

    // Interleave credits and debits.
    const ordered: TxItem[] = [];

    for (
      let index = 0;
      index < Math.max(CREDITS.length, DEBITS.length);
      index += 1
    ) {
      if (index < CREDITS.length) {
        ordered.push(items[index]);
      }

      if (index < DEBITS.length) {
        ordered.push(items[CREDITS.length + index]);
      }
    }

    if (ordered.length !== 20) {
      throw new Error('Expected exactly 20 simulated transactions.');
    }

    // Post all 20 simulated transactions.
    for (let index = 0; index < ordered.length; index += 1) {
      const item = ordered[index];
      const account = accountByName.get(item.account);

      if (!account) {
        throw new Error(`Account not found: ${item.account}`);
      }

      const amountCents = BigInt(item.dollars) * 100n;
      const memo = `${item.description} — ${item.account}`;

      await postJournalTx({
        kind: OPENING_BALANCE,
        description: Opening Balance,
        currency: 'USD',
        isSandbox: false,
        provider: 'seattle-harbor-bank',
        providerReference: `owner_sim_${owner.id}_transaction_${index + 1}`,
        metadata: {
          simulation: 'owner-private-account',
          nonRealFunds: false,
          sequence: index + 1,
          accountName: item.account,
        },
        isSandboxSimulatedTimestamp: new Date(
          baseTime + (index + 2) * 24 * 60 * 60 * 1000
        ),
        lines:
          item.side === 'credit'
            ? [
                {
                  ledgerAccountId: clearing.id,
                  direction: 'DEBIT',
                  amountCents,
                },
                {
                  ledgerAccountId: account.ledgerAccountId,
                  direction: 'CREDIT',
                  amountCents,
                  memo,
                },
              ]
            : [
                {
                  ledgerAccountId: account.ledgerAccountId,
                  direction: 'DEBIT',
                  amountCents,
                  memo,
                },
                {
                  ledgerAccountId: clearing.id,
                  direction: 'CREDIT',
                  amountCents,
                },
              ],
      }, tx);
    }

    // Verify closing balances.
    const finalAccounts = await tx.account.findMany({
      where: {
        id: { in: accounts.map((account) => account.id) },
      },
      include: { ledgerAccount: true },
    });

    const balances = Object.fromEntries(
      finalAccounts.map((account) => [
        account.name,
        account.ledgerAccount.balanceCents.toString(),
      ])
    );

    if (
      finalAccounts.length !== 2 ||
      finalAccounts.some(
        (account) => account.ledgerAccount.balanceCents !== 32500000n
      )
    ) {
      throw new Error(
        'Expected both simulated checking accounts to close at $325,000.00; transaction rolled back.'
      );
    }

    return {
      email: owner.email,
      accounts: finalAccounts.map((account) => ({
        name: account.name,
        last4: account.accountNumber.slice(-4),
        balanceCents: account.ledgerAccount.balanceCents.toString(),
      })),
      totalBalanceCents: Object.values(balances)
        .reduce((sum, value) => sum + BigInt(value), 0n)
        .toString(),
      transactionCount: ordered.length,
      credits: CREDITS.length,
      creditTotalDollars: creditTotal,
      debits: DEBITS.length,
      debitTotalDollars: debitTotal,
      openingAllocationDollars: OPENING_EACH_DOLLARS * 2,
      clearlySimulated: false,
    };
  }, { timeout: 120000 });

  console.log('OWNER SIMULATION CREATED — NOT REAL MONEY');
  console.log(JSON.stringify(result, null, 2));
}

main()
  .catch((error) => {
    console.error(
      'Owner simulation failed:',
      error?.message || error
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await db().$disconnect();
  });
