"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Logo from "@/components/Logo";
import {
  IconHome, IconReceipt, IconCard, IconTransfer, IconWallet, IconPlus, IconMinus,
  IconSpark, IconUser, IconBell, IconShield, IconSettings, IconLogout, IconMenu, IconX,
  IconSearch, IconDownload, IconEye, IconCheck, IconClock, IconPhone, IconMail, IconBuilding,
} from "@/components/Icons";

type Txn = any;
type CardT = any;

const NAV = [
  { id: "overview", label: "Overview", icon: IconHome },
  { id: "transactions", label: "Transactions", icon: IconReceipt },
  { id: "cards", label: "My Cards", icon: IconCard },
  { id: "transfer", label: "Transfers", icon: IconTransfer },
  { id: "payment", label: "Payments", icon: IconWallet },
  { id: "deposit", label: "Deposit", icon: IconPlus },
  { id: "withdraw", label: "Withdraw", icon: IconMinus },
  { id: "savings", label: "Savings", icon: IconSpark },
  { id: "beneficiaries", label: "Beneficiaries", icon: IconUser },
  { id: "statements", label: "Statements", icon: IconDownload },
  { id: "notifications", label: "Notifications", icon: IconBell },
  { id: "profile", label: "Profile", icon: IconUser },
  { id: "security", label: "Security", icon: IconShield },
  { id: "support", label: "Support", icon: IconPhone },
  { id: "activity", label: "Account Activity", icon: IconClock },
];

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const dateFmt = (d: string) => new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [section, setSection] = useState("overview");
  const [drawer, setDrawer] = useState(false);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard");
      if (res.status === 401) { router.push("/login"); return; }
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not load dashboard.");
      setData(d);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { void load(); }, [load]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  if (loading)
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <p className="text-sm font-semibold text-navy-600">Loading your secure dashboard…</p>
      </div>
    );

  if (error || !data)
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error || "Dashboard unavailable."}</p>
        <Link href="/login" className="mt-4 inline-block rounded-full bg-navy-900 px-6 py-3 text-sm font-semibold text-white">Sign In</Link>
      </div>
    );

  const { user, account, transactions, cards, notifications, beneficiaries, unread, monthly } = data;

  return (
    <div className="min-h-screen bg-navy-50">
      {/* Topbar */}
      <div className="sticky top-0 z-40 border-b border-navy-100 bg-white">
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button className="grid h-10 w-10 place-items-center rounded-full border border-navy-200 lg:hidden" onClick={() => setDrawer(true)} aria-label="Open menu">
              <IconMenu />
            </button>
            <Logo />
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <button onClick={() => setSection("notifications")} className="relative grid h-10 w-10 place-items-center rounded-full border border-navy-200 text-navy-900 hover:bg-navy-50" aria-label="Notifications">
              <IconBell />
              {unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-gold-500 px-1 text-[11px] font-bold text-navy-950">{unread}</span>}
            </button>
            <button onClick={() => setSection("profile")} className="flex items-center gap-2 rounded-full border border-navy-200 py-1 pl-1 pr-3 hover:bg-navy-50">
              {user.profileImage ? (
                <img src={user.profileImage} alt="Profile" className="h-8 w-8 rounded-full object-cover" />
              ) : (
                <span className="grid h-8 w-8 place-items-center rounded-full bg-navy-900 text-xs font-bold text-gold-300">{user.name.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase()}</span>
              )}
              <span className="hidden max-w-32 truncate text-sm font-semibold text-navy-900 sm:block">{user.name}</span>
            </button>
            <button onClick={logout} className="hidden items-center gap-2 rounded-full border border-navy-200 px-4 py-2 text-sm font-semibold text-navy-900 hover:bg-navy-50 sm:inline-flex">
              <IconLogout className="h-4 w-4" /> Sign Out
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6 sm:px-6">
        {/* Sidebar (desktop) */}
        <aside className="sticky top-24 hidden h-fit w-64 shrink-0 rounded-3xl border border-navy-100 bg-white p-3 shadow-card lg:block">
          <nav className="space-y-1" aria-label="Dashboard">
            {NAV.map((n) => (
              <button
                key={n.id}
                onClick={() => setSection(n.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${section === n.id ? "bg-navy-900 text-white" : "text-navy-800 hover:bg-navy-50"}`}
              >
                <n.icon className="h-5 w-5 shrink-0" />
                {n.label}
                {n.id === "notifications" && unread > 0 && (
                  <span className="ml-auto rounded-full bg-gold-500 px-2 py-0.5 text-[11px] font-bold text-navy-950">{unread}</span>
                )}
              </button>
            ))}
          </nav>
          <div className="mt-4 border-t border-navy-100 pt-3">
            <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50">
              <IconLogout className="h-5 w-5" /> Sign Out
            </button>
          </div>
        </aside>

        {/* Mobile drawer */}
        {drawer && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-navy-950/50" onClick={() => setDrawer(false)} />
            <div className="absolute left-0 top-0 h-full w-72 overflow-y-auto bg-white p-4 shadow-lift">
              <div className="mb-4 flex items-center justify-between">
                <Logo />
                <button onClick={() => setDrawer(false)} className="grid h-10 w-10 place-items-center rounded-full border border-navy-200" aria-label="Close menu"><IconX /></button>
              </div>
              <nav className="space-y-1" aria-label="Dashboard mobile">
                {NAV.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => { setSection(n.id); setDrawer(false); }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium ${section === n.id ? "bg-navy-900 text-white" : "text-navy-800 hover:bg-navy-50"}`}
                  >
                    <n.icon className="h-5 w-5 shrink-0" />{n.label}
                  </button>
                ))}
              </nav>
            </div>
          </div>
        )}

        {/* Content */}
        <section className="min-w-0 flex-1">
          {toast && <div className="mb-4 flex gap-2 rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-medium text-white shadow-card"><IconCheck className="mt-0.5 h-4 w-4 shrink-0" />{toast}</div>}
          {section === "overview" && <Overview data={data} go={setSection} />}
          {section === "transactions" && <Transactions data={data} notify={notify} />}
          {section === "cards" && <Cards data={data} notify={notify} refresh={load} />}
          {(section === "transfer" || section === "payment" || section === "deposit" || section === "withdraw") && (
            <MoneyForm kind={section} data={data} notify={notify} refresh={load} />
          )}
          {section === "savings" && <Savings data={data} notify={notify} refresh={load} />}
          {section === "beneficiaries" && <Beneficiaries data={data} notify={notify} refresh={load} />}
          {section === "statements" && <Statements data={data} notify={notify} />}
          {section === "notifications" && <Notifications data={data} notify={notify} refresh={load} />}
          {section === "profile" && <Profile data={data} notify={notify} refresh={load} />}
          {section === "security" && <Security data={data} notify={notify} refresh={load} />}
          {section === "support" && <Support notify={notify} />}
          {section === "activity" && <Activity data={data} />}
        </section>
      </div>
    </div>
  );
}

function SectionTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-5">
      <h1 className="font-serif text-2xl font-semibold text-navy-950 sm:text-3xl">{title}</h1>
      {sub && <p className="mt-1 text-sm text-navy-600">{sub}</p>}
    </div>
  );
}

function Overview({ data, go }: { data: any; go: (s: string) => void }) {
  const { user, account, transactions, monthly, notifications } = data;
  const recent = transactions.slice(0, 6);
  const maxMonth = Math.max(1, ...monthly.map((m: any) => Math.max(m.deposits, m.withdrawals)));

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    transactions.filter((t: Txn) => t.type === "DEBIT").forEach((t: Txn) => map.set(t.category, (map.get(t.category) || 0) + t.amount));
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [transactions]);
  const maxCat = Math.max(1, ...byCategory.map((c) => c[1]));

  return (
    <div>
      <SectionTitle title={`Welcome back, ${user.name.split(" ")[0]}`} sub="Your premium banking overview — all figures calculated live from your transactions." />

      {!user.emailVerified && (
        <div className="mb-5 rounded-2xl border border-gold-200 bg-gold-50 px-4 py-3 text-sm text-navy-900">
          <strong>Email not verified.</strong> Use the verification link from registration, or{" "}
          <Link href="/forgot-password" className="font-bold underline">request help</Link> from support.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-3xl bg-navy-950 p-6 text-white shadow-card">
          <p className="text-xs font-semibold uppercase tracking-widest text-navy-300">Current balance</p>
          <p className="mt-2 font-serif text-3xl">{money(account.currentBalance)}</p>
          <p className="mt-1 text-xs text-navy-300">Calculated from {transactions.length} transactions</p>
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-widest text-navy-500">Available balance</p>
          <p className="mt-2 font-serif text-3xl text-navy-950">{money(account.currentBalance)}</p>
          <p className="mt-1 text-xs text-navy-500">Sample / simulated funds</p>
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-widest text-navy-500">Total deposits</p>
          <p className="mt-2 font-serif text-3xl text-emerald-600">{money(account.totalDeposits)}</p>
          <p className="mt-1 text-xs text-navy-500">All credits posted</p>
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-widest text-navy-500">Total withdrawals</p>
          <p className="mt-2 font-serif text-3xl text-navy-950">{money(account.totalWithdrawals)}</p>
          <p className="mt-1 text-xs text-navy-500">All debits posted</p>
        </div>
      </div>

      <div className="mt-4 rounded-3xl bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg font-semibold text-navy-950">{account.type}</h2>
            <p className="text-sm text-navy-600">{account.maskedNumber} · {account.status} · Holder: {user.name}</p>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">{account.status}</span>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-navy-500">
          Opening (illustrative) balance: {money(account.openingBalance)} · Current balance is computed automatically: opening + credits − debits.
          Balances are sample/simulated funds until connected to a verified funding source.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button onClick={() => go("transfer")} className="rounded-full bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800">Transfer</button>
          <button onClick={() => go("deposit")} className="rounded-full border border-navy-200 px-5 py-2.5 text-sm font-semibold text-navy-900 hover:bg-navy-50">Deposit</button>
          <button onClick={() => go("withdraw")} className="rounded-full border border-navy-200 px-5 py-2.5 text-sm font-semibold text-navy-900 hover:bg-navy-50">Withdraw</button>
          <button onClick={() => go("statements")} className="rounded-full border border-navy-200 px-5 py-2.5 text-sm font-semibold text-navy-900 hover:bg-navy-50">Statements</button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <div className="rounded-3xl bg-white p-6 shadow-card">
          <h2 className="font-serif text-lg font-semibold text-navy-950">Monthly activity</h2>
          <div className="mt-5 flex h-40 items-end gap-3">
            {monthly.map((m: any) => (
              <div key={m.label} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex w-full items-end justify-center gap-1">
                  <div className="w-3 rounded-t bg-emerald-500" style={{ height: `${Math.max(4, (m.deposits / maxMonth) * 120)}px` }} title={`Deposits ${money(m.deposits)}`} />
                  <div className="w-3 rounded-t bg-navy-900" style={{ height: `${Math.max(4, (m.withdrawals / maxMonth) * 120)}px` }} title={`Withdrawals ${money(m.withdrawals)}`} />
                </div>
                <span className="text-[11px] font-medium text-navy-500">{m.label}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-navy-500"><span className="text-emerald-600">■</span> Deposits · <span className="text-navy-900">■</span> Withdrawals (last 6 months)</p>
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-card">
          <h2 className="font-serif text-lg font-semibold text-navy-950">Spending overview</h2>
          <div className="mt-4 space-y-3">
            {byCategory.map(([cat, amt]: [string, number]) => (
              <div key={cat}>
                <div className="flex justify-between text-sm"><span className="font-medium text-navy-800">{cat}</span><span className="text-navy-600">{money(amt)}</span></div>
                <div className="mt-1 h-2 rounded-full bg-navy-50"><div className="h-2 rounded-full bg-gold-500" style={{ width: `${(amt / maxCat) * 100}%` }} /></div>
              </div>
            ))}
            {byCategory.length === 0 && <p className="text-sm text-navy-500">No spending yet.</p>}
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-3xl bg-white p-6 shadow-card">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-semibold text-navy-950">Recent transactions</h2>
          <button onClick={() => go("transactions")} className="text-sm font-bold text-navy-900 underline">View all</button>
        </div>
        <div className="mt-4 divide-y divide-navy-50">
          {recent.map((t: Txn) => (
            <div key={t.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-navy-950">{t.description}</p>
                <p className="text-xs text-navy-500">{dateFmt(t.date)} · {t.reference}</p>
              </div>
              <p className={`shrink-0 text-sm font-bold ${t.type === "CREDIT" ? "text-emerald-600" : "text-navy-950"}`}>
                {t.type === "CREDIT" ? "+" : "−"}{money(t.amount)}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 rounded-3xl bg-white p-6 shadow-card">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-semibold text-navy-950">Banking notifications</h2>
          <button onClick={() => go("notifications")} className="text-sm font-bold text-navy-900 underline">Notification centre</button>
        </div>
        <div className="mt-3 space-y-2">
          {notifications.slice(0, 3).map((n: any) => (
            <p key={n.id} className="rounded-xl bg-navy-50 px-4 py-3 text-sm text-navy-800"><strong>{n.title}.</strong> {n.message}</p>
          ))}
        </div>
      </div>
    </div>
  );
}

function Transactions({ data, notify }: { data: any; notify: (m: string) => void }) {
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [receipt, setReceipt] = useState<Txn | null>(null);

  const filtered = useMemo(() => {
    let list = data.transactions as Txn[];
    if (type) list = list.filter((t) => t.type === type);
    if (status) list = list.filter((t) => t.status === status);
    if (q) list = list.filter((t) => t.description.toLowerCase().includes(q.toLowerCase()) || t.reference.toLowerCase().includes(q.toLowerCase()));
    if (from) list = list.filter((t) => new Date(t.date) >= new Date(from));
    if (to) list = list.filter((t) => new Date(t.date) <= new Date(to + "T23:59:59"));
    return list;
  }, [data.transactions, type, status, q, from, to]);

  const sel = "rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-gold-500";

  return (
    <div>
      <SectionTitle title="Transaction history" sub={`${filtered.length} of ${data.transactions.length} transactions · Running balances computed from your $800,000 opening balance.`} />
      <div className="rounded-3xl bg-white p-5 shadow-card">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <div className="relative sm:col-span-2">
            <IconSearch className="absolute left-3 top-3 h-5 w-5 text-navy-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search description or reference…" className="w-full rounded-xl border border-navy-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-gold-500" />
          </div>
          <select value={type} onChange={(e) => setType(e.target.value)} className={sel} aria-label="Type filter">
            <option value="">All types</option><option value="DEBIT">Debits</option><option value="CREDIT">Credits</option>
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={sel} aria-label="Status filter">
            <option value="">All statuses</option><option>Completed</option><option>Pending</option><option>Processing</option>
          </select>
          <div className="flex gap-2">
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={`${sel} w-full`} aria-label="From date" />
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={`${sel} w-full`} aria-label="To date" />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={() => { setType(""); setStatus(""); setQ(""); setFrom(""); setTo(""); }} className="rounded-full border border-navy-200 px-4 py-2 text-xs font-semibold text-navy-900 hover:bg-navy-50">Clear filters</button>
          <a href="/api/statement" className="inline-flex items-center gap-1.5 rounded-full bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800"><IconDownload className="h-4 w-4" /> Download CSV statement</a>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-3xl bg-white shadow-card">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead>
            <tr className="border-b border-navy-100 text-xs uppercase tracking-wider text-navy-500">
              <th className="px-5 py-4">Description</th><th className="px-5 py-4">Reference</th><th className="px-5 py-4">Date</th>
              <th className="px-5 py-4">Type</th><th className="px-5 py-4 text-right">Amount</th><th className="px-5 py-4">Status</th>
              <th className="px-5 py-4 text-right">Balance</th><th className="px-5 py-4">Receipt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-50">
            {filtered.map((t: Txn) => (
              <tr key={t.id} className="hover:bg-navy-50/60">
                <td className="px-5 py-3.5 font-medium text-navy-950">{t.description}</td>
                <td className="px-5 py-3.5 font-mono text-xs text-navy-600">{t.reference}</td>
                <td className="px-5 py-3.5 text-navy-600">{dateFmt(t.date)}</td>
                <td className="px-5 py-3.5"><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${t.type === "CREDIT" ? "bg-emerald-50 text-emerald-700" : "bg-navy-50 text-navy-800"}`}>{t.type}</span></td>
                <td className={`px-5 py-3.5 text-right font-bold ${t.type === "CREDIT" ? "text-emerald-600" : "text-navy-950"}`}>{t.type === "CREDIT" ? "+" : "−"}{money(t.amount)}</td>
                <td className="px-5 py-3.5 text-navy-600">{t.status}</td>
                <td className="px-5 py-3.5 text-right text-navy-800">{money(t.runningBalance)}</td>
                <td className="px-5 py-3.5"><button onClick={() => setReceipt(t)} className="rounded-full border border-navy-200 px-3 py-1.5 text-xs font-semibold text-navy-900 hover:bg-navy-50">View</button></td>
              </tr>
            ))}
            {filtered.length === 0 && <tr><td colSpan={8} className="px-5 py-10 text-center text-navy-500">No transactions match your filters.</td></tr>}
          </tbody>
        </table>
      </div>

      {receipt && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/50 p-4" onClick={() => setReceipt(null)}>
          <div className="w-full max-w-md rounded-3xl bg-white p-7 shadow-lift" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-serif text-xl font-semibold text-navy-950">Transaction receipt</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-navy-500">Description</dt><dd className="font-semibold text-navy-950">{receipt.description}</dd></div>
              <div className="flex justify-between"><dt className="text-navy-500">Reference</dt><dd className="font-mono text-xs">{receipt.reference}</dd></div>
              <div className="flex justify-between"><dt className="text-navy-500">Date</dt><dd>{dateFmt(receipt.date)}</dd></div>
              <div className="flex justify-between"><dt className="text-navy-500">Type</dt><dd>{receipt.type}</dd></div>
              <div className="flex justify-between"><dt className="text-navy-500">Amount</dt><dd className="font-bold">{money(receipt.amount)}</dd></div>
              <div className="flex justify-between"><dt className="text-navy-500">Status</dt><dd>{receipt.status}</dd></div>
              <div className="flex justify-between"><dt className="text-navy-500">Running balance</dt><dd className="font-bold">{money(receipt.runningBalance)}</dd></div>
              <div className="flex justify-between"><dt className="text-navy-500">Simulated</dt><dd>{receipt.simulated ? "Yes — sample funds" : "No"}</dd></div>
            </dl>
            <div className="mt-6 flex gap-2">
              <button onClick={() => { window.print(); notify("Print dialog opened — save as PDF if you like."); }} className="flex-1 rounded-full bg-navy-900 py-3 text-sm font-semibold text-white hover:bg-navy-800">Print / Save PDF</button>
              <button onClick={() => setReceipt(null)} className="flex-1 rounded-full border border-navy-200 py-3 text-sm font-semibold text-navy-900 hover:bg-navy-50">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Cards({ data, notify, refresh }: { data: any; notify: (m: string) => void; refresh: () => void }) {
  const [details, setDetails] = useState<CardT | null>(null);
  const [password, setPassword] = useState("");
  const [limitEdit, setLimitEdit] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");

  async function act(cardId: string, action: string, extra: any = {}) {
    setBusy(cardId + action);
    try {
      const res = await fetch("/api/cards", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cardId, action, ...extra }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Card action failed.");
      if (action === "details") setDetails(d.card);
      else { notify(`Card ${action} completed.`); refresh(); }
    } catch (e: any) {
      notify(e.message);
    } finally {
      setBusy("");
    }
  }

  return (
    <div>
      <SectionTitle title="Premium banking cards" sub="Sample cards until genuine card issuing is integrated. All controls are live." />
      <div className="grid gap-5 lg:grid-cols-2">
        {data.cards.map((c: CardT) => (
          <div key={c.id} className="rounded-3xl bg-navy-950 p-6 text-white shadow-lift">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-[0.25em] text-gold-300">{c.type} Debit</span>
              <span className={`rounded-full px-3 py-1 text-[11px] font-bold ${c.status === "Active" ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"}`}>{c.status}</span>
            </div>
            <p className="mt-8 font-mono text-xl tracking-widest">•••• •••• •••• {c.last4}</p>
            <div className="mt-6 flex items-end justify-between text-sm">
              <div><p className="text-[11px] uppercase tracking-widest text-navy-300">Cardholder</p><p className="mt-1 font-semibold uppercase">{data.user.name}</p></div>
              <div><p className="text-[11px] uppercase tracking-widest text-navy-300">Expires</p><p className="mt-1 font-semibold">{c.expiry}</p></div>
              <div><p className="text-[11px] uppercase tracking-widest text-navy-300">Limit</p><p className="mt-1 font-semibold">{money(c.limit)}</p></div>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              {c.status === "Active" ? (
                <button disabled={!!busy} onClick={() => act(c.id, "freeze")} className="rounded-full bg-white px-4 py-2 text-xs font-bold text-navy-950 hover:bg-navy-100 disabled:opacity-60">Freeze Card</button>
              ) : (
                <button disabled={!!busy} onClick={() => act(c.id, "unfreeze")} className="rounded-full bg-gold-400 px-4 py-2 text-xs font-bold text-navy-950 hover:bg-gold-300 disabled:opacity-60">Unfreeze Card</button>
              )}
              <button onClick={() => { setDetails(c); setPassword(""); }} className="rounded-full border border-white/30 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10">View Details</button>
              <button disabled={!!busy} onClick={() => act(c.id, "replace")} className="rounded-full border border-white/30 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10">Request Replacement</button>
            </div>
            <div className="mt-3 flex gap-2">
              <input value={limitEdit[c.id] || ""} onChange={(e) => setLimitEdit({ ...limitEdit, [c.id]: e.target.value })} placeholder="New limit ($100–$50,000)" className="w-full rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs text-white placeholder:text-navy-300 outline-none" />
              <button disabled={!!busy} onClick={() => act(c.id, "limit", { limit: Number(limitEdit[c.id]) })} className="shrink-0 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20">Set Limit</button>
            </div>
          </div>
        ))}
      </div>

      {details && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/50 p-4" onClick={() => setDetails(null)}>
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-lift" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-serif text-lg font-semibold text-navy-950">Card details</h2>
            <p className="mt-1 text-xs text-navy-500">Enter your account password to reveal full details.</p>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Account password" className="mt-4 w-full rounded-xl border border-navy-200 px-4 py-3 text-sm outline-none focus:border-gold-500" />
            <div className="mt-4 flex gap-2">
              <button onClick={() => act(details.id, "details", { password })} className="flex-1 rounded-full bg-navy-900 py-3 text-sm font-semibold text-white hover:bg-navy-800">Reveal</button>
              <button onClick={() => setDetails(null)} className="flex-1 rounded-full border border-navy-200 py-3 text-sm font-semibold text-navy-900">Cancel</button>
            </div>
            {details.number && <p className="mt-4 rounded-xl bg-navy-50 px-4 py-3 text-center font-mono text-sm text-navy-950">{details.number}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function MoneyForm({ kind, data, notify, refresh }: { kind: string; data: any; notify: (m: string) => void; refresh: () => void }) {
  const [form, setForm] = useState({ amount: "", description: "", beneficiary: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const titles: Record<string, string> = { transfer: "Transfer funds", payment: "Make a payment", deposit: "Deposit funds", withdraw: "Withdraw funds" };
  const subs: Record<string, string> = {
    transfer: "Simulated transfer between your accounts or to a beneficiary. No real funds move.",
    payment: "Simulated bill or merchant payment. No real funds move.",
    deposit: "Simulated deposit (e.g., mobile check). Credited instantly in this demo.",
    withdraw: "Simulated withdrawal. Debited instantly in this demo.",
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/money", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, ...form }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Transaction failed.");
      notify(`Simulated ${kind} completed — new balance ${money(d.currentBalance)}.`);
      setForm({ amount: "", description: "", beneficiary: "" });
      refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const input = "w-full rounded-xl border border-navy-200 px-4 py-3 text-sm outline-none focus:border-gold-500 focus:ring-2 focus:ring-gold-200";

  return (
    <div>
      <SectionTitle title={titles[kind]} sub={subs[kind]} />
      <div className="max-w-xl rounded-3xl bg-white p-7 shadow-card">
        <p className="rounded-xl bg-gold-50 px-4 py-3 text-xs font-semibold text-navy-800">Simulated banking function — clearly labeled. Current balance: {money(data.account.currentBalance)}</p>
        {error && <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{error}</div>}
        <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
          <div>
            <label htmlFor="amount" className="mb-1.5 block text-sm font-semibold text-navy-900">Amount (USD)</label>
            <input id="amount" type="number" min="0.01" step="0.01" className={input} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
          </div>
          <div>
            <label htmlFor="desc" className="mb-1.5 block text-sm font-semibold text-navy-900">Description</label>
            <input id="desc" className={input} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="e.g., Rent payment" required />
          </div>
          {(kind === "transfer" || kind === "payment") && (
            <div>
              <label htmlFor="bene" className="mb-1.5 block text-sm font-semibold text-navy-900">Beneficiary (optional)</label>
              <input id="bene" className={input} value={form.beneficiary} onChange={(e) => setForm({ ...form, beneficiary: e.target.value })} placeholder="Name or saved beneficiary" />
            </div>
          )}
          <button disabled={loading} className="w-full rounded-full bg-navy-900 py-3.5 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-60">
            {loading ? "Processing…" : `Submit ${kind}`}
          </button>
        </form>
      </div>
    </div>
  );
}

function Savings({ data, notify, refresh }: { data: any; notify: (m: string) => void; refresh: () => void }) {
  const [amount, setAmount] = useState("");
  const [direction, setDirection] = useState<"to-savings" | "from-savings">("to-savings");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const savingsBalance = Number(data.savings?.currentBalance || 0);

  async function move() {
    setError("");
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) { setError("Enter a valid amount."); return; }
    setSaving(true);
    try {
      const res = await fetch("/api/savings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: n, direction }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Transfer failed.");
      notify(`Simulated transfer complete. Checking ${money(d.checkingBalance)} · Savings ${money(d.savingsBalance)}.`);
      setAmount("");
      refresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <SectionTitle title="Premium Savings" sub="Illustrative savings account with a simulated 4.25% APY. No real interest is paid." />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl bg-navy-950 p-7 text-white shadow-card">
          <p className="text-xs font-semibold uppercase tracking-widest text-navy-300">Savings balance (sample funds)</p>
          <p className="mt-2 font-serif text-4xl">{money(savingsBalance)}</p>
          <p className="mt-2 text-xs text-navy-300">Account {data.savings?.maskedNumber || "Not available"} · Sample ledger balance</p>
        </div>
        <div className="rounded-3xl bg-white p-7 shadow-card">
          <h2 className="font-serif text-lg font-semibold text-navy-950">Move funds between accounts</h2>
          {error && <p className="mt-3 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
          <label className="mt-4 block text-sm font-semibold text-navy-900" htmlFor="savings-direction">Transfer direction</label>
          <select id="savings-direction" value={direction} onChange={(e) => setDirection(e.target.value as "to-savings" | "from-savings")} className="mt-1 w-full rounded-xl border border-navy-200 px-4 py-3 text-sm outline-none focus:border-gold-500">
            <option value="to-savings">Checking → Savings</option>
            <option value="from-savings">Savings → Checking</option>
          </select>
          <div className="mt-3 flex gap-2">
            <input type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (USD)" className="w-full rounded-xl border border-navy-200 px-4 py-3 text-sm outline-none focus:border-gold-500" />
            <button disabled={saving} onClick={move} className="shrink-0 rounded-full bg-navy-900 px-6 py-3 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60">{saving ? "Moving…" : "Transfer"}</button>
          </div>
          <p className="mt-3 text-xs text-navy-500">Both sides of this simulated transfer are recorded in the account transaction history. No real funds move.</p>
        </div>
      </div>
      <div className="mt-4 rounded-3xl bg-white p-6 shadow-card">
        <h2 className="font-serif text-lg font-semibold text-navy-950">Savings account activity</h2>
        <div className="mt-3 divide-y divide-navy-100">
          {(data.savings?.transactions || []).slice(0, 8).map((t: Txn) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div><p className="font-semibold text-navy-900">{t.description}</p><p className="text-xs text-navy-500">{dateFmt(t.date)} · {t.reference}</p></div>
              <div className="text-right"><p className={`font-bold ${t.type === "CREDIT" ? "text-emerald-600" : "text-navy-950"}`}>{t.type === "CREDIT" ? "+" : "−"}{money(t.amount)}</p><p className="text-xs text-navy-500">Balance {money(t.runningBalance)}</p></div>
            </div>
          ))}
          {!data.savings?.transactions?.length && <p className="py-4 text-sm text-navy-500">No savings transfers yet.</p>}
        </div>
      </div>
    </div>
  );
}

function Beneficiaries({ data, notify, refresh }: { data: any; notify: (m: string) => void; refresh: () => void }) {
  const [form, setForm] = useState({ name: "", bank: "", accountNumber: "" });
  const [error, setError] = useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const res = await fetch("/api/beneficiaries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not add beneficiary.");
      notify("Beneficiary added.");
      setForm({ name: "", bank: "", accountNumber: "" });
      refresh();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function remove(id: string) {
    await fetch(`/api/beneficiaries?id=${id}`, { method: "DELETE" });
    notify("Beneficiary removed.");
    refresh();
  }

  const input = "w-full rounded-xl border border-navy-200 px-4 py-3 text-sm outline-none focus:border-gold-500";

  return (
    <div>
      <SectionTitle title="Beneficiary management" sub="Save payees for faster simulated transfers and payments." />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl bg-white p-6 shadow-card">
          <h2 className="font-serif text-lg font-semibold text-navy-950">Add beneficiary</h2>
          {error && <p className="mt-3 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
          <form onSubmit={add} className="mt-4 space-y-3">
            <input className={input} placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <input className={input} placeholder="Bank name" value={form.bank} onChange={(e) => setForm({ ...form, bank: e.target.value })} required />
            <input className={input} placeholder="Account number" value={form.accountNumber} onChange={(e) => setForm({ ...form, accountNumber: e.target.value })} required />
            <button className="w-full rounded-full bg-navy-900 py-3 text-sm font-bold text-white hover:bg-navy-800">Add Beneficiary</button>
          </form>
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-card">
          <h2 className="font-serif text-lg font-semibold text-navy-950">Saved beneficiaries</h2>
          <div className="mt-4 space-y-3">
            {data.beneficiaries.map((b: any) => (
              <div key={b.id} className="flex items-center justify-between gap-3 rounded-2xl bg-navy-50 px-4 py-3">
                <div>
                  <p className="text-sm font-bold text-navy-950">{b.name}</p>
                  <p className="text-xs text-navy-600">{b.bank} · •••• {b.accountNumber.slice(-4)}</p>
                </div>
                <button onClick={() => remove(b.id)} className="rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50">Remove</button>
              </div>
            ))}
            {data.beneficiaries.length === 0 && <p className="text-sm text-navy-500">No beneficiaries yet. Add your first one.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

function Statements({ data, notify }: { data: any; notify: (m: string) => void }) {
  return (
    <div>
      <SectionTitle title="Statements & downloads" sub="Print a PDF-ready statement or download your full history as CSV." />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl bg-white p-6 shadow-card">
          <h2 className="font-serif text-lg font-semibold text-navy-950">Download CSV statement</h2>
          <p className="mt-2 text-sm text-navy-600">Includes every transaction with running balances, references, and statuses.</p>
          <a href="/api/statement" className="mt-4 inline-flex items-center gap-2 rounded-full bg-navy-900 px-6 py-3 text-sm font-semibold text-white hover:bg-navy-800"><IconDownload className="h-4 w-4" /> Download CSV</a>
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-card">
          <h2 className="font-serif text-lg font-semibold text-navy-950">Print statement (PDF)</h2>
          <p className="mt-2 text-sm text-navy-600">Opens your browser print dialog — choose “Save as PDF”.</p>
          <button onClick={() => { window.print(); notify("Print dialog opened."); }} className="mt-4 rounded-full border border-navy-200 px-6 py-3 text-sm font-semibold text-navy-900 hover:bg-navy-50">Print Statement</button>
        </div>
      </div>
      <div className="mt-4 rounded-3xl bg-white p-6 shadow-card">
        <h2 className="font-serif text-lg font-semibold text-navy-950">Statement preview</h2>
        <p className="mt-1 text-sm text-navy-600">{data.user.name} · {data.account.maskedNumber} · {data.account.type} · Balance {money(data.account.currentBalance)}</p>
        <div className="mt-4 max-h-72 overflow-y-auto scroll-thin divide-y divide-navy-50">
          {data.transactions.map((t: Txn) => (
            <div key={t.id} className="flex justify-between gap-3 py-2 text-sm">
              <span className="text-navy-800">{dateFmt(t.date)} — {t.description}</span>
              <span className={`font-bold ${t.type === "CREDIT" ? "text-emerald-600" : "text-navy-950"}`}>{t.type === "CREDIT" ? "+" : "−"}{money(t.amount)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Notifications({ data, notify, refresh }: { data: any; notify: (m: string) => void; refresh: () => void }) {
  async function mark(id?: string) {
    await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(id ? { id } : { all: true }) });
    notify(id ? "Notification marked as read." : "All notifications marked as read.");
    refresh();
  }
  return (
    <div>
      <SectionTitle title="Notification centre" sub={`${data.unread} unread`} />
      <div className="mb-4 flex gap-2">
        <button onClick={() => mark()} className="rounded-full bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800">Mark all as read</button>
      </div>
      <div className="space-y-3">
        {data.notifications.map((n: any) => (
          <div key={n.id} className={`rounded-3xl bg-white p-5 shadow-card ${n.read ? "opacity-70" : ""}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-navy-950">{n.title} {!n.read && <span className="ml-1 rounded-full bg-gold-100 px-2 py-0.5 text-[10px] font-bold text-gold-700">NEW</span>}</p>
                <p className="mt-1 text-sm text-navy-700">{n.message}</p>
                <p className="mt-1 text-xs text-navy-500">{new Date(n.createdAt).toLocaleString("en-US")}</p>
              </div>
              {!n.read && <button onClick={() => mark(n.id)} className="shrink-0 rounded-full border border-navy-200 px-3 py-1.5 text-xs font-semibold text-navy-900 hover:bg-navy-50">Mark read</button>}
            </div>
          </div>
        ))}
        {data.notifications.length === 0 && <p className="rounded-3xl bg-white p-6 text-sm text-navy-500 shadow-card">No notifications yet.</p>}
      </div>
    </div>
  );
}

function Profile({ data, notify, refresh }: { data: any; notify: (m: string) => void; refresh: () => void }) {
  const [form, setForm] = useState({ name: data.user.name, phone: data.user.phone, address: data.user.address || "", city: data.user.city || "", state: data.user.state || "", zip: data.user.zip || "", emailNotifications: Boolean(data.user.emailNotifications), smsNotifications: Boolean(data.user.smsNotifications) });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { setError("Please choose an image file."); return; }
    if (file.size > 1_800_000) { setError("Choose an image smaller than 1.8 MB for this demo profile store."); return; }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profileImage: reader.result }) });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || "Upload failed.");
        notify("Profile picture updated — it will stay after you sign out and back in.");
        refresh();
      } catch (err: any) {
        setError(err.message);
      }
    };
    reader.readAsDataURL(file);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Save failed.");
      notify("Profile saved to your account.");
      refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const input = "w-full rounded-xl border border-navy-200 px-4 py-3 text-sm outline-none focus:border-gold-500 focus:ring-2 focus:ring-gold-200";

  return (
    <div>
      <SectionTitle title="Customer profile" sub="Changes save to the database and persist across sign-ins." />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-3xl bg-white p-6 text-center shadow-card">
          {data.user.profileImage ? (
            <img src={data.user.profileImage} alt="Profile" className="mx-auto h-28 w-28 rounded-full object-cover ring-4 ring-gold-200" />
          ) : (
            <span className="mx-auto grid h-28 w-28 place-items-center rounded-full bg-navy-900 text-3xl font-bold text-gold-300">{data.user.name.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase()}</span>
          )}
          <p className="mt-4 font-serif text-xl font-semibold text-navy-950">{data.user.name}</p>
          <p className="text-sm text-navy-600">{data.user.email}</p>
          <p className="mt-1 text-xs text-navy-500">{data.user.emailVerified ? "Email verified" : "Email not verified"}</p>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
          <button onClick={() => fileRef.current?.click()} className="mt-4 w-full rounded-full bg-navy-900 py-3 text-sm font-semibold text-white hover:bg-navy-800">Upload / Change Photo</button>
          <p className="mt-2 text-xs text-navy-500">Opens your phone gallery or computer files.</p>
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-card lg:col-span-2">
          <h2 className="font-serif text-lg font-semibold text-navy-950">Personal information</h2>
          {error && <p className="mt-3 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
          <form onSubmit={save} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block text-sm font-semibold text-navy-900">Full name</label><input className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><label className="mb-1 block text-sm font-semibold text-navy-900">Phone</label><input className={input} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div className="sm:col-span-2"><label className="mb-1 block text-sm font-semibold text-navy-900">Street address</label><input className={input} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
            <div><label className="mb-1 block text-sm font-semibold text-navy-900">City</label><input className={input} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="mb-1 block text-sm font-semibold text-navy-900">State</label><input className={input} value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} /></div>
              <div><label className="mb-1 block text-sm font-semibold text-navy-900">ZIP</label><input className={input} value={form.zip} onChange={(e) => setForm({ ...form, zip: e.target.value })} /></div>
            </div>
            <fieldset className="space-y-3 rounded-xl border border-navy-100 p-4 sm:col-span-2">
              <legend className="px-1 text-sm font-semibold text-navy-900">Notification preferences</legend>
              <label className="flex items-center gap-3 text-sm text-navy-800"><input type="checkbox" checked={form.emailNotifications} onChange={(e) => setForm({ ...form, emailNotifications: e.target.checked })} className="h-4 w-4 accent-navy-900" /> Email account alerts</label>
              <label className="flex items-center gap-3 text-sm text-navy-800"><input type="checkbox" checked={form.smsNotifications} onChange={(e) => setForm({ ...form, smsNotifications: e.target.checked })} className="h-4 w-4 accent-navy-900" /> SMS account alerts (simulated)</label>
            </fieldset>
            <button disabled={saving} className="rounded-full bg-navy-900 py-3 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-60 sm:col-span-2">{saving ? "Saving…" : "Save Profile"}</button>
          </form>
        </div>
      </div>
    </div>
  );
}

function Security({ data, notify, refresh }: { data: any; notify: (m: string) => void; refresh: () => void }) {
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [error, setError] = useState("");

  async function changePw(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (form.newPassword !== form.confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    try {
      const res = await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword: form.currentPassword, newPassword: form.newPassword }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Password change failed.");
      notify("Password changed successfully.");
      setForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function toggle2fa() {
    try {
      const res = await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ twoFactor: !data.user.twoFactor }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not update.");
      notify(`Two-factor authentication ${data.user.twoFactor ? "disabled" : "enabled"} (simulated).`);
      refresh();
    } catch (err: any) {
      notify(err.message);
    }
  }

  const input = "w-full rounded-xl border border-navy-200 px-4 py-3 text-sm outline-none focus:border-gold-500";

  return (
    <div>
      <SectionTitle title="Security settings" sub="Manage your password, two-factor authentication, and session." />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl bg-white p-6 shadow-card">
          <h2 className="font-serif text-lg font-semibold text-navy-950">Change password</h2>
          {error && <p className="mt-3 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
          <form onSubmit={changePw} className="mt-4 space-y-3">
            <input type="password" className={input} placeholder="Current password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} required />
            <input type="password" className={input} placeholder="New password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} required />
            <input type="password" className={input} placeholder="Confirm new password" value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} required />
            <button className="w-full rounded-full bg-navy-900 py-3 text-sm font-bold text-white hover:bg-navy-800">Update Password</button>
          </form>
        </div>
        <div className="space-y-4">
          <div className="rounded-3xl bg-white p-6 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg font-semibold text-navy-950">Two-factor authentication</h2>
                <p className="mt-1 text-sm text-navy-600">Currently {data.user.twoFactor ? "enabled" : "disabled"} (simulated toggle).</p>
              </div>
              <button onClick={toggle2fa} className={`rounded-full px-5 py-2.5 text-sm font-semibold ${data.user.twoFactor ? "bg-red-50 text-red-700" : "bg-navy-900 text-white"}`}>
                {data.user.twoFactor ? "Disable" : "Enable"}
              </button>
            </div>
          </div>
          <div className="rounded-3xl bg-white p-6 shadow-card">
            <h2 className="font-serif text-lg font-semibold text-navy-950">Session</h2>
            <p className="mt-1 text-sm text-navy-600">Your signed session expires after 7 days or when you sign out. Signing out ends the session immediately.</p>
            <p className="mt-2 text-sm text-navy-800">Email: <strong>{data.user.email}</strong> · Verified: <strong>{data.user.emailVerified ? "Yes" : "No"}</strong></p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Support({ notify }: { notify: (m: string) => void }) {
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not send.");
      notify(d.message);
      setForm({ name: "", email: "", subject: "", message: "" });
    } catch (err: any) {
      setError(err.message);
    }
  }

  const input = "w-full rounded-xl border border-navy-200 px-4 py-3 text-sm outline-none focus:border-gold-500";

  return (
    <div>
      <SectionTitle title="Customer support" sub="24/7 phone support, email, and in-dashboard messaging." />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl bg-white p-6 shadow-card">
          <h2 className="font-serif text-lg font-semibold text-navy-950">Contact options</h2>
          <ul className="mt-4 space-y-3 text-sm text-navy-800">
            <li className="flex gap-3"><IconPhone className="mt-0.5 h-5 w-5 shrink-0 text-gold-600" /><span><strong>1-800-555-0142</strong> — 24/7 toll-free</span></li>
            <li className="flex gap-3"><IconMail className="mt-0.5 h-5 w-5 shrink-0 text-gold-600" /><span><strong>support@seattleharbor.bank</strong></span></li>
            <li className="flex gap-3"><IconBuilding className="mt-0.5 h-5 w-5 shrink-0 text-gold-600" /><span><strong>1201 Third Avenue, Seattle, WA 98101</strong></span></li>
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/support" className="rounded-full border border-navy-200 px-4 py-2 text-xs font-semibold text-navy-900 hover:bg-navy-50">Support &amp; FAQs</Link>
            <Link href="/security" className="rounded-full border border-navy-200 px-4 py-2 text-xs font-semibold text-navy-900 hover:bg-navy-50">Security Center</Link>
            <Link href="/contact" className="rounded-full border border-navy-200 px-4 py-2 text-xs font-semibold text-navy-900 hover:bg-navy-50">Contact Page</Link>
          </div>
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-card">
          <h2 className="font-serif text-lg font-semibold text-navy-950">Send a secure message</h2>
          {error && <p className="mt-3 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
          <form onSubmit={submit} className="mt-4 space-y-3">
            <input className={input} placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <input type="email" className={input} placeholder="Email address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            <input className={input} placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required />
            <textarea className={input} rows={4} placeholder="How can we help?" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required />
            <button className="w-full rounded-full bg-navy-900 py-3 text-sm font-bold text-white hover:bg-navy-800">Send Message</button>
          </form>
        </div>
      </div>
    </div>
  );
}

function Activity({ data }: { data: any }) {
  const items = [
    ...data.transactions.slice(0, 10).map((t: Txn) => ({ kind: "txn" as const, date: t.date, title: t.description, sub: `${t.type} · ${money(t.amount)} · ${t.status}` })),
    ...data.notifications.slice(0, 5).map((n: any) => ({ kind: "note" as const, date: n.createdAt, title: n.title, sub: n.message })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div>
      <SectionTitle title="Account activity" sub="Your latest banking activity in one timeline." />
      <div className="rounded-3xl bg-white p-6 shadow-card">
        <div className="space-y-4">
          {items.map((it, i) => (
            <div key={i} className="flex gap-4">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${it.kind === "txn" ? "bg-navy-900 text-gold-300" : "bg-gold-100 text-gold-700"}`}>
                {it.kind === "txn" ? <IconReceipt className="h-5 w-5" /> : <IconBell className="h-5 w-5" />}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-navy-950">{it.title}</p>
                <p className="truncate text-sm text-navy-600">{it.sub}</p>
                <p className="text-xs text-navy-500">{new Date(it.date).toLocaleString("en-US")}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
