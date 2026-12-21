import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAccountSummary, ref } from "@/lib/transactions";
import { err } from "@/lib/validate";

/**
 * Moves simulated funds between the customer's own checking and savings accounts.
 * Both ledger entries are written atomically; this does not move real money.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not authenticated." }, { status: 401 });

  const checking = user.accounts.find((account: { type: string }) => account.type === "Premium Checking");
  const savings = user.accounts.find((account: { type: string }) => account.type === "Premium Savings");
  if (!checking || !savings) return err("Checking and savings accounts are required.", 404);

  const body = await req.json().catch(() => ({}));
  const amount = Number(body.amount);
  const direction = body.direction;
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000)
    return err("Amount must be greater than $0 and at most $1,000,000.");
  const cents = Math.round(amount * 100);
  if (Math.abs(amount * 100 - cents) > 1e-7) return err("Amounts must use no more than two decimal places.");
  if (!["to-savings", "from-savings"].includes(direction)) return err("Choose a valid transfer direction.");

  const [checkingSummary, savingsSummary] = await Promise.all([
    getAccountSummary(checking.id),
    getAccountSummary(savings.id),
  ]);
  const normalizedAmount = cents / 100;
  const sourceBalance = direction === "to-savings" ? checkingSummary!.currentBalance : savingsSummary!.currentBalance;
  if (normalizedAmount > sourceBalance) return err("Insufficient funds in the selected source account.");

  const toSavings = direction === "to-savings";
  const sharedDescription = toSavings ? "Transfer between own accounts — savings deposit" : "Transfer between own accounts — savings withdrawal";
  const common = { amount: normalizedAmount, status: "Completed", category: "Transfer", simulated: true };
  await prisma.$transaction([
    prisma.transaction.create({
      data: {
        ...common,
        accountId: toSavings ? checking.id : savings.id,
        reference: ref(),
        description: sharedDescription,
        type: "DEBIT",
      },
    }),
    prisma.transaction.create({
      data: {
        ...common,
        accountId: toSavings ? savings.id : checking.id,
        reference: ref(),
        description: sharedDescription,
        type: "CREDIT",
      },
    }),
  ]);

  const [updatedChecking, updatedSavings] = await Promise.all([
    getAccountSummary(checking.id),
    getAccountSummary(savings.id),
  ]);
  return Response.json({
    ok: true,
    simulated: true,
    checkingBalance: updatedChecking!.currentBalance,
    savingsBalance: updatedSavings!.currentBalance,
  }, { status: 201 });
}
