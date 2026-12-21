/**
 * Explicit CLI sandbox fixture seeder (`npm run db:seed:demo`).
 * Creates ONE isolated sandbox explorer user whose balances are 100% simulated ($800,000.00 exact
 * across 21 non-real ledger postings and 2 non-working test cards). Never touches real customer
 * accounts, never marks live cards as issued, and is hard-disabled on Vercel.
 */
import { loadEnvConfig } from '@next/env';
import { db } from '../src/lib/db';
import { createSandboxExplorer } from '../src/lib/sandbox';

loadEnvConfig(process.cwd(), process.env.NODE_ENV !== 'production');

async function main() {
  if (process.env.VERCEL === '1' || process.env.VERCEL_ENV === 'production') {
    throw new Error('Sandbox seeding is disabled on Vercel deployments.');
  }
  const isLocalDb = Boolean(process.env.DATABASE_URL && /127\.0\.0\.1|localhost/.test(process.env.DATABASE_URL));
  if (isLocalDb && process.env.ALLOW_SANDBOX_PROVIDER !== 'true') {
    process.env.ALLOW_SANDBOX_PROVIDER = 'true';
  }
  if (process.env.ALLOW_SANDBOX_PROVIDER !== 'true') {
    throw new Error('Refusing to seed unless ALLOW_SANDBOX_PROVIDER=true is explicitly set.');
  }

  const created = await createSandboxExplorer({
    language: process.env.SEED_SANDBOX_LANGUAGE || 'en',
    country: process.env.SEED_SANDBOX_COUNTRY || 'US',
  });
  const rows = (await db().$queryRawUnsafe(
    'SELECT "balanceCents"::text AS "balanceCents" FROM "LedgerAccount" WHERE "id" = $1',
    created.checking.ledgerAccountId,
  )) as Array<{ balanceCents: string }>;

  console.log('Sandbox Explorer seeded (SIMULATED, non-real funds only):');
  console.log(`  User ID:     ${created.user.id}`);
  console.log(`  Email:       ${created.user.email} (sandbox fixture — use "Explore the Sandbox" login)`);
  console.log(`  Checking:    ••••${created.checking.accountNumber.slice(-4)} = $800,000.00 simulated (balanceCents=${rows[0]?.balanceCents})`);
  console.log('  Cards:       2 non-working Sandbox test cards (never usable for real payments)');
  process.exit(0);
}

main().catch((err) => {
  console.error('Sandbox seed failed:', err?.message || err);
  process.exit(1);
});
