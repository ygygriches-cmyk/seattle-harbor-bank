import { randomBytes } from 'node:crypto';
import { db } from './db';
import { hashPassword, encryptField, randomToken } from './crypto';
import { createAccountTx } from './accounts';
import { postJournalTx, ensureClearingLedger } from './ledger';
import { issueCardWithProvider } from './providers/cards';
import { createNotification } from './notifications';
import { auditLog } from './auth';
import { ApiError } from './errors';
import { isSandboxAllowed } from './provider-config';


// $10,000 distributed over 8 credit simulations (besides the $800,000 opening simulation).
const SANDBOX_SMALL_CREDITS = [1200, 850, 1600, 950, 2100, 700, 1300, 1300]; // dollars, sum = 10,000
// $10,000 distributed over 12 debit simulations so ending simulated balance is exactly $800,000.
const SANDBOX_DEBITS = [450, 300, 1200, 650, 800, 950, 275, 1800, 500, 1400, 675, 1000]; // sum = 10,000

export function sandboxSimulatorEnabled(): boolean {
  return isSandboxAllowed();
}

export async function createSandboxExplorer(input: {
  language?: string;
  country?: string;
}) {
  if (!isSandboxAllowed()) throw new ApiError(403, 'SANDBOX_DISABLED');

  const email = `sandbox-${randomBytes(8).toString('hex')}@sandbox.invalid`;
  const passwordHash = await hashPassword(randomToken(32));
  const language = input.language || 'en';
  const country = input.country || 'US';

  const result = await db().$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        fullName: 'Sandbox Explorer',
        phone: '',
        country,
        language,
        timezone: country === 'US' ? 'America/New_York' : 'UTC',
        passwordHash,
        emailVerifiedAt: new Date(),
        status: 'ACTIVE',
        isSandbox: true,
      },
    });

    const checking = await createAccountTx(
      { userId: user.id, type: 'CHECKING', name: 'Harbor Checking (Sandbox)', isSandbox: true },
      tx,
    );
    const savings = await createAccountTx(
      { userId: user.id, type: 'SAVINGS', name: 'Harbor Savings (Sandbox)', isSandbox: true },
      tx,
    );

    const clearing = await ensureClearingLedger(tx);

    // Build a chronological sequence of 21 customer-account postings:
    // Credit #1: simulated opening allocation of $800,000.
    // Remaining 8 credits ($10,000 total) and 12 debits ($10,000 total).
    // Ending ledger balance = exactly $800,000.00, backed by 21 balanced journal entries.
    type SimItem = { side: 'credit' | 'debit'; dollars: number; kind: 'OPENING_BALANCE' | 'DEPOSIT' | 'WITHDRAWAL' | 'EXTERNAL_TRANSFER' | 'BILL_PAYMENT' | 'CARD_PURCHASE'; code: string };
    const sequence: SimItem[] = [
      { side: 'credit', dollars: 800000, kind: 'OPENING_BALANCE', code: 'Opening simulated funding' },
    ];
    // Interleave small credits and debits deterministically.
    const debits: SimItem[] = SANDBOX_DEBITS.map((dollars, i) => ({
      side: 'debit',
      dollars,
      kind: (['CARD_PURCHASE', 'BILL_PAYMENT', 'WITHDRAWAL', 'EXTERNAL_TRANSFER'] as const)[i % 4],
      code: `Simulated debit D${String(i + 1).padStart(2, '0')}`,
    }));
    const credits: SimItem[] = SANDBOX_SMALL_CREDITS.map((dollars, i) => ({
      side: 'credit',
      dollars,
      kind: 'DEPOSIT',
      code: `Simulated credit C${String(i + 2).padStart(2, '0')}`,
    }));
    // Pattern: c, d, d, c, d, d ... keeping chronological and varied.
    let ci = 0;
    let di = 0;
    for (let step = 0; step < 20; step += 1) {
      if ((step % 3 !== 1 && ci < credits.length) || di >= debits.length) {
        sequence.push(credits[ci++]);
      } else {
        sequence.push(debits[di++]);
      }
    }
    // Move any remaining items in.
    while (ci < credits.length) sequence.push(credits[ci++]);
    while (di < debits.length) sequence.push(debits[di++]);

    const totalDebitsDollars = sequence.filter((s) => s.side === 'debit').reduce((a, s) => a + s.dollars, 0);
    const totalNonOpeningCredits = sequence.filter((s) => s.side === 'credit' && s.kind !== 'OPENING_BALANCE').reduce((a, s) => a + s.dollars, 0);
    if (sequence.length !== 21 || totalDebitsDollars !== 10000 || totalNonOpeningCredits !== 10000) {
      throw new Error('Sandbox ledger fixture invariant violated.');
    }

    const baseTime = Date.now() - 52 * 24 * 3600_000;
    for (let i = 0; i < sequence.length; i += 1) {
      const item = sequence[i];
      const stamp = new Date(baseTime + (i * 2.5 * 24 + (i % 7) * 0.13) * 3600_000);
      const amountCents = BigInt(item.dollars) * 100n;
      await postJournalTx(
        {
          kind: item.kind,
          description: `[SANDBOX] ${item.code} — simulated non-real funds`,
          currency: 'USD',
          isSandbox: true,
          provider: 'sandbox-simulator',
          providerReference: `sbx_journal_${user.id.slice(-8)}_${i + 1}`,
          metadata: { sandboxScenario: item.code, nonRealFunds: true },
          lines: item.side === 'credit'
            ? [
                { ledgerAccountId: clearing.id, direction: 'DEBIT', amountCents },
                {
                  ledgerAccountId: checking.ledgerAccountId,
                  direction: 'CREDIT',
                  amountCents,
                  memo: `[SANDBOX] ${item.code}`,
                },
              ]
            : [
                {
                  ledgerAccountId: checking.ledgerAccountId,
                  direction: 'DEBIT',
                  amountCents,
                  memo: `[SANDBOX] ${item.code}`,
                },
                { ledgerAccountId: clearing.id, direction: 'CREDIT', amountCents },
              ],
          isSandboxSimulatedTimestamp: stamp,
        },
        tx,
      );
    }

    // Clearly simulated external funding/bill counterparties for testing provider holds and webhooks.
    await tx.beneficiary.createMany({
      data: [
        {
          userId: user.id,
          kind: 'EXTERNAL',
          category: 'FUNDING_SOURCE',
          name: 'Sandbox External Bank Simulator',
          bankName: 'Sandbox Clearing Simulator',
          routingNumber: 'SIM-ROUTING-01',
          accountNumberEncrypted: encryptField('SIMACCOUNT100001'),
          accountLast4: '0001',
          country: 'US',
          status: 'VERIFIED',
          verifiedAt: new Date(),
          provider: 'sandbox-banking-simulator',
          providerBeneficiaryId: `sbx_ben_${randomBytes(6).toString('hex')}`,
          isSandbox: true,
        },
        {
          userId: user.id,
          kind: 'EXTERNAL',
          category: 'BILLER',
          name: 'Sandbox Utility & Payee Simulator',
          bankName: 'Sandbox Clearing Simulator',
          routingNumber: 'SIM-ROUTING-02',
          accountNumberEncrypted: encryptField('SIMACCOUNT200002'),
          accountLast4: '0002',
          country: 'US',
          status: 'VERIFIED',
          verifiedAt: new Date(),
          provider: 'sandbox-banking-simulator',
          providerBeneficiaryId: `sbx_ben_${randomBytes(6).toString('hex')}`,
          isSandbox: true,
        },
      ],
    });

    await tx.beneficiary.create({
      data: {
        userId: user.id,
        kind: 'INTERNAL',
        category: 'RECIPIENT',
        name: savings.name,
        bankName: 'Seattle Harbor Ledger (Sandbox)',
        targetAccountId: savings.id,
        accountLast4: savings.accountNumber.slice(-4),
        country,
        status: 'VERIFIED',
        verifiedAt: new Date(),
        isSandbox: true,
      },
    });

    await createNotification(
      {
        userId: user.id,
        category: 'ACCOUNT',
        title: 'Sandbox environment ready',
        body: 'All balances and transactions in this session are simulated and clearly labeled.',
        titleKey: 'notifSandboxTitle',
        bodyKey: 'notifSandboxBody',
        href: '/dashboard',
      },
      tx,
    );

    await auditLog(
      {
        userId: user.id,
        action: 'SANDBOX_EXPLORER_PROVISIONED',
        entityType: 'User',
        entityId: user.id,
        metadata: { simulated: true, ledgerEntries: 21 },
      },
      tx,
    );

    return { user, checking, savings };
  }, { timeout: 60_000 });

  // Issue two explicitly labeled sandbox cards outside the long ledger transaction.
  for (const type of ['PHYSICAL', 'VIRTUAL'] as const) {
    const issued = await issueCardWithProvider({
      type,
      cardholderName: result.user.fullName,
      currency: 'USD',
      dailyLimitCents: 200000n,
      monthlyLimitCents: 1000000n,
      allowSandbox: true,
    });
    await db().card.create({
      data: {
        userId: result.user.id,
        accountId: result.checking.id,
        type,
        cardholderName: result.user.fullName,
        brand: issued.brand,
        last4: issued.last4,
        expiryMonth: issued.expiryMonth,
        expiryYear: issued.expiryYear,
        status: issued.status,
        provider: issued.provider,
        providerCardId: issued.providerCardId,
        sandboxDetailsEnc: issued.sandboxDetails ? encryptField(issued.sandboxDetails) : null,
        isSandbox: true,
        issuedAt: new Date(),
      },
    });
  }

  return result;
}

