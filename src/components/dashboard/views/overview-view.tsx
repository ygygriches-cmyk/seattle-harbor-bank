'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeftRight, Send, CreditCard, FileText, ArrowUpRight, ArrowDownRight,
  Wallet, PiggyBank, Eye, EyeOff, ArrowRight, Building2, ShieldCheck, Zap, Receipt, Clock,
  Landmark, Users, Bell, LifeBuoy, ChevronDown, ChevronUp, Plus, History,
} from 'lucide-react';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';
import { accountTypeLabel, txKindLabel, type AccountSummary, type TxItem } from '../shared';
import { BalanceToggleButton, useHiddenBalances, MASKED_BALANCE } from '@/components/balance-visibility';
import { LiveDateTime } from '@/components/live-datetime';

interface OverviewResponse {
  user: { fullName: string; language: string; timezone?: string; isSandbox: boolean };
  accounts: AccountSummary[];
  totals: {
    availableBalanceCents: string; currentBalanceCents: string;
    totalCreditsCents: string; totalDebitsCents: string; activeHoldsCents: string;
  };
  monthlyActivity: Array<{ monthKey: string; creditsCents: string; debitsCents: string }>;
  recentTransactions: TxItem[];
}

const SLIDES = [
  { id: '1', title: 'Banking built for', highlight: 'Ambition', sub: 'Clear balances and secure transfers.', cta: 'Explore', href: '/dashboard/accounts', icon: Building2 },
  { id: '2', title: 'Pay all your', highlight: 'bills', sub: 'Schedule payments from one place.', cta: 'Pay bills', href: '/dashboard/payments', icon: Receipt },
  { id: '3', title: 'Our services are', highlight: 'Faster & Better', sub: 'Instant transfers and real-time alerts.', cta: 'Explore', href: '/dashboard/transfers', icon: Zap },
  { id: '4', title: 'Your money,', highlight: 'Protected', sub: 'Bank-grade security and full control.', cta: 'Security', href: '/dashboard/security', icon: ShieldCheck },
];

const ALL_ACTIONS = [
  { href: '/dashboard/transfers', label: 'Add Money', icon: Plus, desc: 'Add money to your accounts' },
  { href: '/dashboard/transfers', label: 'Transfer', icon: ArrowLeftRight, desc: 'Send money between accounts' },
  { href: '/dashboard/payments', label: 'Pay bills', icon: Send, desc: 'Schedule and pay bills' },
  { href: '/dashboard/cards', label: 'Cards', icon: CreditCard, desc: 'Manage your cards' },
  { href: '/dashboard/statements', label: 'Statements', icon: FileText, desc: 'Download statements' },
  { href: '/dashboard/accounts', label: 'Accounts', icon: Building2, desc: 'View account details' },
  { href: '/dashboard/security', label: 'Security', icon: ShieldCheck, desc: 'Security and 2FA' },
  { href: '/dashboard/savings', label: 'Savings', icon: PiggyBank, desc: 'Savings goals and accounts' },
  { href: '/dashboard/loans', label: 'Loans', icon: Landmark, desc: 'Apply and manage loans' },
  { href: '/dashboard/beneficiaries', label: 'Beneficiaries', icon: Users, desc: 'Manage beneficiaries' },
  { href: '/dashboard/transactions', label: 'Transactions', icon: Receipt, desc: 'Full transaction history' },
  { href: '/dashboard/notifications', label: 'Notifications', icon: Bell, desc: 'Alerts and messages' },
  { href: '/dashboard/support', label: 'Support', icon: LifeBuoy, desc: 'Help and contact' },
];

function firstName(n: string) { return n.trim().split(/\s+/)[0] || n; }
function greeting(h: number) { return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
function cleanDesc(raw: string) {
  return raw.replace(/^\[SANDBOX\]\s*/i, '').replace(/^\[SIMULATED\]\s*/i, '').replace(/^Simulated\s+/i, '')
    .replace(/;?\s*not real funds\s*/i, '').replace(/\s*Sandbox\s*$/i, '').replace(/\s{2,}/g, ' ').trim();
}

function PromoCarousel() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setIndex((i) => (i + 1) % SLIDES.length), 4000);
    return () => window.clearInterval(id);
  }, []);
  const slide = SLIDES[index];
  const Icon = slide.icon;
  return (
    <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#071b3d] to-[#0d3366] text-white shadow-sm" data-testid="promo-carousel">
      <div className="relative flex items-center gap-3 px-4 py-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#e7b84f] to-[#c9982f]">
          <Icon className="h-5 w-5 text-[#071b3d]" strokeWidth={2} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#f0ca70]">Seattle Harbor Bank</p>
          <h2 className="truncate text-sm font-bold sm:text-base">{slide.title} <span className="text-[#e7b84f]">{slide.highlight}</span></h2>
          <p className="truncate text-[11px] text-white/70">{slide.sub}</p>
        </div>
        <Link href={slide.href} className="shrink-0 rounded-full bg-[#e7b84f] px-3 py-1.5 text-[11px] font-extrabold text-[#071b3d]">{slide.cta}</Link>
      </div>
      <div className="flex justify-center gap-1.5 pb-2.5">
        {SLIDES.map((s, i) => (
          <button key={s.id} type="button" aria-label={`Slide ${i + 1}`} onClick={() => setIndex(i)}
            className={`h-1.5 rounded-full transition-all ${i === index ? 'w-5 bg-[#e7b84f]' : 'w-1.5 bg-white/30'}`} />
        ))}
      </div>
    </section>
  );
}

export default function OverviewView() {
  const { dict, money, date } = useApp();
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [greet, setGreet] = useState('Welcome');
  const [vis, setVis] = useState<Record<string, boolean>>({});
  const [showAllActions, setShowAllActions] = useState(false);
  const { hidden, toggle } = useHiddenBalances();
  const fmt = (c: string, cur = 'USD') => (hidden ? MASKED_BALANCE : money(c, cur));

  useEffect(() => { setGreet(greeting(new Date().getHours())); }, []);
  useEffect(() => {
    let on = true;
    apiFetch<OverviewResponse>('/api/dashboard/overview')
      .then((r) => { if (on) { setData(r); setError(''); } })
      .catch((e) => { if (on) setError(errorMessage(dict, e)); })
      .finally(() => { if (on) setLoading(false); });
    return () => { on = false; };
  }, [dict]);

  if (loading) return <div className="rounded-2xl border border-navy-100 bg-white p-10 text-center text-sm font-semibold text-navy-700">{dict.common.loading}</div>;
  if (!data) return <div className="rounded-2xl border border-red-100 bg-white p-10 text-center text-sm font-semibold text-red-600" role="alert">{error || 'Unable to load.'}</div>;

  const monthly = data.monthlyActivity || [];
  const maxM = Math.max(1, ...monthly.map((m) => Math.max(Number(m.creditsCents) || 0, Number(m.debitsCents) || 0)));
  const accounts = (data.accounts || []).filter((a) => a.status !== 'CLOSED').slice(0, 4);
  const recent = data.recentTransactions || [];
  const visibleActions = showAllActions ? ALL_ACTIONS : ALL_ACTIONS.slice(0, 7);

  const primary = (data.accounts || []).find((a) => a.status !== 'CLOSED' && (a.type === 'CHECKING' || a.type === 'PERSONAL')) || (data.accounts || [])[0];
  const primaryNumber = primary?.accountNumber || '';
  const maskedNumber = primaryNumber ? `•••• ${String(primaryNumber).slice(-4)}` : '';

  return (
    <div className="space-y-5" data-testid="dashboard-overview">
      <section className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-navy-400">Seattle Harbor Bank</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-navy-950">{greet}, {firstName(data.user.fullName)}</h1>
          <div className="mt-1.5 flex items-center gap-2 text-xs text-navy-500">
            <Clock className="h-3.5 w-3.5 text-navy-400" aria-hidden="true" />
            <LiveDateTime className="font-medium tabular-nums text-navy-600" />
          </div>
        </div>
        <BalanceToggleButton hidden={hidden} onToggle={toggle} className="border-navy-200 text-navy-800 hover:bg-navy-50" />
      </section>

      <section className="grid gap-4 lg:grid-cols-12">
        <div className="relative overflow-hidden rounded-2xl bg-[#0a2242] p-5 text-white shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-white/90 truncate">
              {primaryNumber ? `${hidden ? maskedNumber : primaryNumber} | ${data.user.fullName}` : 'Available balance'}
            </p>
            <button type="button" onClick={toggle} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label={hidden ? 'Show balance' : 'Hide balance'}>
              {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <p className="mt-3 font-display text-3xl font-bold tabular-nums sm:text-4xl" data-testid="overview-available-balance">
            {fmt(data.totals.availableBalanceCents)}
          </p>
          <p className="mt-1 text-xs text-white/60">Last updated just now</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/dashboard/transfers" className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-xs font-semibold text-white hover:bg-white/25">
              <Plus className="h-3.5 w-3.5" /> Add Money
            </Link>
            <Link href="/dashboard/transactions" className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-xs font-semibold text-white hover:bg-white/25">
              <History className="h-3.5 w-3.5" /> History
            </Link>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3 border-t border-white/15 pt-4 text-sm">
            <div><p className="text-[10px] uppercase text-white/55">Current</p><p className="font-bold tabular-nums">{fmt(data.totals.currentBalanceCents)}</p></div>
            <div><p className="text-[10px] uppercase text-white/55">Holds</p><p className="font-bold tabular-nums">{fmt(data.totals.activeHoldsCents)}</p></div>
            <div><p className="text-[10px] uppercase text-white/55">Accounts</p><p className="font-bold">{data.accounts.length} linked</p></div>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
          <div className="flex items-center gap-3 rounded-2xl border border-navy-100 bg-white p-4 shadow-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><ArrowDownRight className="h-5 w-5" /></div>
            <div><p className="text-xs font-semibold text-navy-500">Money in</p><p className="text-lg font-bold tabular-nums">{fmt(data.totals.totalCreditsCents)}</p></div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-navy-100 bg-white p-4 shadow-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-700"><ArrowUpRight className="h-5 w-5" /></div>
            <div><p className="text-xs font-semibold text-navy-500">Money out</p><p className="text-lg font-bold tabular-nums">{fmt(data.totals.totalDebitsCents)}</p></div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-navy-100 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-navy-950">Quick actions</h2>
          <button
            type="button"
            onClick={() => setShowAllActions((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#173c70]"
            aria-expanded={showAllActions}
          >
            {showAllActions ? 'Show less' : 'See all'}
            {showAllActions ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
        {showAllActions ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {ALL_ACTIONS.map((a) => {
              const Icon = a.icon;
              return (
                <Link
                  key={a.label}
                  href={a.href}
                  className="flex items-center gap-3 rounded-xl border border-navy-100 bg-[#f8fafc] px-3 py-3 hover:bg-white hover:shadow-sm"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#173c70] shadow-sm ring-1 ring-navy-100">
                    <Icon className="h-4 w-4" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-navy-950">{a.label}</p>
                    <p className="text-[11px] text-navy-500">{a.desc}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {visibleActions.map((a) => {
              const Icon = a.icon;
              return (
                <Link key={a.label} href={a.href} className="flex flex-col items-center gap-2 rounded-xl border border-navy-100 bg-[#f8fafc] px-2 py-3 text-center hover:bg-white hover:shadow-sm">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#173c70] shadow-sm ring-1 ring-navy-100"><Icon className="h-4 w-4" strokeWidth={2.2} /></span>
                  <span className="text-[11px] font-semibold text-navy-800">{a.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <PromoCarousel />

      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-navy-950">Your accounts</h2>
            <p className="text-xs text-navy-500">Balances and account details</p>
          </div>
          <Link href="/dashboard/accounts" className="inline-flex items-center gap-1 text-xs font-bold text-[#173c70]">Manage <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {accounts.length === 0 ? (
            <div className="rounded-2xl border border-navy-100 bg-white p-6 text-sm text-navy-500 md:col-span-2">No accounts linked yet.</div>
          ) : accounts.map((a) => {
            const show = Boolean(vis[a.id]);
            const Icon = a.type === 'SAVINGS' ? PiggyBank : Wallet;
            return (
              <div key={a.id} className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#edf3fc] text-[#173c70]"><Icon className="h-5 w-5" /></div>
                    <div>
                      <p className="font-display text-base font-bold text-navy-950">{a.name || accountTypeLabel(dict, a.type)}</p>
                      <p className="text-xs text-navy-500">{accountTypeLabel(dict, a.type)}</p>
                    </div>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase ${a.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{a.status}</span>
                </div>
                <div className="mt-4 flex items-center justify-between rounded-xl bg-[#f1f5fb] px-3.5 py-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-navy-500">Account number</p>
                    <p className="mt-1 font-mono text-sm font-bold" dir="ltr">{show ? a.accountNumber : `•••• ${String(a.accountNumber).slice(-4)}`}</p>
                  </div>
                  <button type="button" onClick={() => setVis((p) => ({ ...p, [a.id]: !p[a.id] }))} className="flex h-9 w-9 items-center justify-center rounded-xl border border-navy-200 bg-white" aria-label="Toggle number">
                    {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="mt-4 flex items-end justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-navy-500">Available</p>
                    <p className="mt-1 font-display text-xl font-bold tabular-nums">{fmt(a.availableBalanceCents || a.currentBalanceCents, a.currency)}</p>
                  </div>
                  <Link href="/dashboard/accounts" className="text-xs font-bold text-[#173c70]">Details</Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {monthly.length > 0 && (
        <section className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-navy-950">Monthly activity</h2>
              <p className="mt-0.5 text-xs text-navy-500">Credits vs debits</p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Credits</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-navy-400" /> Debits</span>
            </div>
          </div>
          <div className="mt-4 space-y-3">
            {monthly.map((m) => {
              const c = Number(m.creditsCents) || 0;
              const d = Number(m.debitsCents) || 0;
              const cPct = Math.min(100, Math.round((c / maxM) * 100));
              const dPct = Math.min(100, Math.round((d / maxM) * 100));
              return (
                <div key={m.monthKey}>
                  <div className="mb-1 flex justify-between text-xs font-semibold text-navy-700">
                    <span>{m.monthKey}</span>
                    <span className="tabular-nums text-navy-500">+{fmt(m.creditsCents)} / -{fmt(m.debitsCents)}</span>
                  </div>
                  <div className="flex h-2 gap-1 overflow-hidden rounded-full bg-navy-100">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${cPct}%` }} />
                    <div className="h-full rounded-full bg-navy-400" style={{ width: `${dPct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-navy-100 bg-white shadow-sm" data-testid="overview-recent-tx">
        <div className="flex items-center justify-between border-b border-navy-50 px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-navy-950">Recent transactions</h2>
            <p className="text-xs text-navy-500">Latest activity across your accounts</p>
          </div>
          <Link href="/dashboard/transactions" className="inline-flex items-center gap-1 text-xs font-bold text-[#173c70]">View all <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
        {recent.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-navy-500">No recent transactions yet.</p>
        ) : (
          <ul className="divide-y divide-navy-50">
            {recent.slice(0, 8).map((tx) => {
              const isCredit = tx.direction === 'CREDIT' || Number(tx.creditCents || 0) > 0;
              const amount = isCredit ? (tx.creditCents || tx.amountCents || '0') : (tx.debitCents || tx.amountCents || '0');
              const desc = cleanDesc(tx.description || txKindLabel(dict, tx.kind) || 'Transaction');
              return (
                <li key={tx.id} className="flex items-center gap-3 px-5 py-3.5">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${isCredit ? 'bg-emerald-50 text-emerald-700' : 'bg-navy-50 text-navy-700'}`}>
                    {isCredit ? <ArrowDownRight className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-navy-950">{desc}</p>
                    <p className="mt-0.5 text-[11px] text-navy-500">{date(tx.postedAt || tx.createdAt)} · {txKindLabel(dict, tx.kind)}</p>
                  </div>
                  <p className={`shrink-0 text-sm font-bold tabular-nums ${isCredit ? 'text-emerald-700' : 'text-navy-950'}`}>
                    {isCredit ? '+' : '-'}{fmt(String(Math.abs(Number(amount))), tx.currency || 'USD')}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
