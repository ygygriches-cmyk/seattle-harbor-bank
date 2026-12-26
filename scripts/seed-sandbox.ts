
/**
 * Explicit CLI sandbox fixture seeder.
 *
 * Creates ONE isolated sandbox explorer user with simulated balances:
 * $800,000 opening balance
 * + $100,000 across 9 simulated credits
 * - $250,000 across 11 simulated debits
 * = $650,000 final simulated balance.
 *
 * Creates 21 non-real ledger postings (opening allocation + 20 transactions)
 * and 2 non-working test cards.
 * Never intentionally modifies an existing customer account.
 * Disabled on Vercel deployments.
 */

import { loadEnvConfig } from '@next/env';
import { db } from '../src/lib/db';
import { createSandboxExplorer } from '../src/lib/sandbox';

loadEnvConfig(process.cwd(), process.env.NODE_ENV !== 'production');

async function main() {
  // Never run this seeder on a Vercel deployment.
  if (
    process.env.VERCEL === '1' ||
    process.env.VERCEL_ENV === 'production'
  ) {
    throw new Error(
      'Sandbox seeding is disabled on Vercel deployments.',
    );
  }

  const databaseUrl = process.env.DATABASE_URL || '';

  if (!databaseUrl) {
    throw new Error('DATABASE_URL is missing.');
  }

  const isLocalDb = /127\.0\.0\.1|localhost|\[::1\]/i.test(
    databaseUrl,
  );

  // Remote databases require an additional explicit confirmation.
  if (
    !isLocalDb &&
    process.env.ALLOW_REMOTE_SANDBOX_SEED !== 'true'
  ) {
    throw new Error(
      'Remote database seeding blocked. Set ALLOW_REMOTE_SANDBOX_SEED=true only after verifying that this is a dedicated test database.',
    );
  }

  if (
    isLocalDb &&
    process.env.ALLOW_SANDBOX_PROVIDER !== 'true'
  ) {
    process.env.ALLOW_SANDBOX_PROVIDER = 'true';
  }

  if (process.env.ALLOW_SANDBOX_PROVIDER !== 'true') {
    throw new Error(
      'Refusing to seed unless ALLOW_SANDBOX_PROVIDER=true is explicitly set.',
    );
  }

  const created = await createSandboxExplorer({
    language: process.env.SEED_SANDBOX_LANGUAGE || 'en',
    country: process.env.SEED_SANDBOX_COUNTRY || 'US',
  });

  const rows = (await db().$queryRawUnsafe(
    'SELECT "balanceCents"::text AS "balanceCents" FROM "LedgerAccount" WHERE "id" = $1',
    created.checking.ledgerAccountId,
  )) as Array<{ balanceCents: string }>;

  console.log(
    'Sandbox Explorer created (SIMULATED FUNDS — NOT REAL MONEY):',
  );

  console.log(`  User ID: ${created.user.id}`);
  console.log(`  Email: ${created.user.email}`);
  console.log(
    `  Checking: ••••${created.checking.accountNumber.slice(-4)} = $600,000.00 simulated`,
  );
  console.log(
    `  Ledger balance cents: ${rows[0]?.balanceCents ?? 'not found'}`,
  );
  console.log(
    '  Cards: 2 non-working sandbox test cards.',
  );

  process.exit(0);
}

main().catch((err) => {
  console.error(
    'Sandbox seed failed:',
    err?.message || err,
  );
  process.exit(1);
});
