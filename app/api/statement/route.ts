import { getCurrentUser } from "@/lib/auth";
import { getAccountSummary, fmt, fmtDate, type TransactionWithBalance } from "@/lib/transactions";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not authenticated." }, { status: 401 });
  const account = user.accounts.find((item: { type: string }) => item.type === "Premium Checking");
  if (!account) return Response.json({ error: "No account found." }, { status: 404 });

  const summary = await getAccountSummary(account.id);
  const rows = [
    ["Seattle Harbor Bank — Account Statement (CSV)"],
    ["Account holder", user.name],
    ["Account", account.accountNumber],
    ["Type", account.type],
    ["Opening balance", fmt(account.openingBalance)],
    ["Current balance", fmt(summary!.currentBalance)],
    [],
    ["Date", "Reference", "Description", "Type", "Amount", "Status", "Running balance"],
    ...summary!.transactions
      .slice()
      .reverse()
      .map((t: TransactionWithBalance) => [
        fmtDate(t.date),
        t.reference,
        `"${t.description.replace(/"/g, '""')}"`,
        t.type,
        t.amount.toFixed(2),
        t.status,
        t.runningBalance.toFixed(2),
      ]),
  ];
  const csv = rows.map((r) => r.join(",")).join("\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="shb-statement-${account.accountNumber}.csv"`,
    },
  });
}
