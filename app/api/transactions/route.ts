import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getAccountSummary, type TransactionWithBalance } from "@/lib/transactions";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not authenticated." }, { status: 401 });
  const account = user.accounts.find((item: { type: string }) => item.type === "Premium Checking");
  if (!account) return Response.json({ error: "No account found." }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type"); // DEBIT | CREDIT
  const status = searchParams.get("status");
  const q = (searchParams.get("q") || "").toLowerCase();
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const summary = await getAccountSummary(account.id);
  let txns = summary!.transactions;

  if (type) txns = txns.filter((t: TransactionWithBalance) => t.type === type);
  if (status) txns = txns.filter((t: TransactionWithBalance) => t.status === status);
  if (q)
    txns = txns.filter(
      (t) => t.description.toLowerCase().includes(q) || t.reference.toLowerCase().includes(q)
    );
  if (from) txns = txns.filter((t: TransactionWithBalance) => new Date(t.date) >= new Date(from));
  if (to) txns = txns.filter((t: TransactionWithBalance) => new Date(t.date) <= new Date(to + "T23:59:59"));

  return Response.json({ transactions: txns, currentBalance: summary!.currentBalance });
}
