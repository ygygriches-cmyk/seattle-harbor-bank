import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAccountSummary, ref } from "@/lib/transactions";
import { err } from "@/lib/validate";

/**
 * Simulated money movement (transfer / payment / deposit / withdrawal).
 * Creates real transaction records so balances update accurately.
 * Clearly flagged `simulated: true` — no real funds move until a
 * licensed payment rail is integrated.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not authenticated." }, { status: 401 });
  const account = user.accounts.find((item: { type: string }) => item.type === "Premium Checking");
  if (!account) return Response.json({ error: "No account found." }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { kind, amount, description, beneficiary } = body;
  const rawAmount = Number(amount);

  if (!["transfer", "payment", "deposit", "withdraw"].includes(kind))
    return err("Invalid transaction kind.");
  if (!Number.isFinite(rawAmount) || rawAmount <= 0 || rawAmount > 1000000)
    return err("Amount must be greater than $0 and at most $1,000,000.");
  const amountCents = Math.round(rawAmount * 100);
  if (Math.abs(rawAmount * 100 - amountCents) > 1e-7)
    return err("Amounts must use no more than two decimal places.");
  const n = amountCents / 100;
  if (!description?.trim()) return err("Description is required.");

  const summary = await getAccountSummary(account.id);
  const isCredit = kind === "deposit";
  if (!isCredit && n > summary!.currentBalance)
    return err("Insufficient funds for this simulated transaction.");

  const txn = await prisma.transaction.create({
    data: {
      accountId: account.id,
      reference: ref(),
      description: String(description).trim(),
      type: isCredit ? "CREDIT" : "DEBIT",
      amount: n,
      status: "Completed",
      category: kind[0].toUpperCase() + kind.slice(1),
      simulated: true,
    },
  });

  await prisma.notification.create({
    data: {
      userId: user.id,
      title: `Simulated ${kind} completed`,
      message: `${isCredit ? "Credit" : "Debit"} of $${n.toLocaleString("en-US", { minimumFractionDigits: 2 })} — ${String(description).trim()}${beneficiary ? ` to ${beneficiary}` : ""}. Sample funds only.`,
    },
  });

  const updated = await getAccountSummary(account.id);
  return Response.json({ ok: true, transaction: txn, currentBalance: updated!.currentBalance }, { status: 201 });
}
