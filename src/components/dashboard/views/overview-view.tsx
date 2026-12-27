'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeftRight,
  Send,
  CreditCard,
  FileText,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  PiggyBank,
  Eye,
  EyeOff,
  ArrowRight,
  Building2,
  ShieldCheck,
  Gift,
  Zap,
  Receipt,
} from 'lucide-react';

import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';
import {
  accountTypeLabel,
  txKindLabel,
  type AccountSummary,
  type TxItem,
} from '../shared';
import {
  BalanceToggleButton,
  useHiddenBalances,
  MASKED_BALANCE,
} from '@/components/balance-visibility';

interface OverviewResponse {
  user: {
    fullName: string;
    avatarAssetId?: string | null;
    avatarUrl?: string | null;
    language: string;
    timezone?: string;
    isSandbox: boolean;
  };
  accounts: AccountSummary[];
  totals: {
    availableBalanceCents: string;
    currentBalanceCents: string;
    totalDepositsCents: string;
    totalWithdrawalsCents: string;
    totalCreditsCents: string;
    totalDebitsCents: string;
    activeHoldsCents: string;
    allReconciled: boolean;
  };
  monthlyActivity: Array<{ monthKey: string; creditsCents: string; debitsCents: string }>;
  spendingOverview: Array<{ kind: string; amountCents: string }>;
  recentTransactions: TxItem[];
  unreadNotifications: number;
}

const PROMO_SLIDES = [
  {
    id: 'referrals',
    title: 'Earn rewards by',
    highlight: 'Referrals',
    subtitle: 'Invite friends to Seattle Harbor Bank and earn cash rewards when they open an account.',
    cta: 'Share invite',
    href: '/dashboard/transfers',
    icon: Gift,
  },
  {
    id: 'bills',
    title: 'Pay all your',
    highlight: 'bills',
    subtitle: 'Schedule payments and settle utilities, rent, and more from one secure place.',
    cta: 'Pay bills',
    href: '/dashboard/payments',
    icon: Receipt,
  },
  {
    id: 'faster',
    title: 'Our services are',
    highlight: 'Faster & Better',
    subtitle: 'Instant transfers, real-time alerts, and 24/7 access to your accounts.',
    cta: 'Explore',
    href: '/dashboard/transfers',
    icon: Zap,
  },
];

function firstName(fullName: string) {
  return fullName.trim().split(/\s+/)[0] || fullName;
}

function greetingForHour(hour: number) {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function PromoCarousel() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % PROMO_SLIDES.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, []);

  const slide = PROMO_SLIDES[index];
  const Icon = slide.icon;

  return (
    <section className="relative overflow-hidden rounded-3xl bg-[#071b3d] text-white shadow-soft" data-testid="promo-carousel">
      <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#e7b84f]/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-10 h-48 w-48 rounded-full bg-[#3b82f6]/10 blur-3xl" />
      <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="min-w-0 flex-1">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#f0ca70]">
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#e7b84f] text-[10px] font-black text-[#071b3d]">
              SH
            </span>
            Seattle Harbor Bank
          </div>
          <h2 className="font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
            {slide.title}{' '}
            <span className="text-[#e7b84f]">{slide.highlight}</span>
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-white/75">{slide.subtitle}</p>
          <Link
            href={slide.href}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#e7b84f] px-4 py-2.5 text-xs font-extrabold text-[#071b3d] transition hover:bg-[#f0ca70]"
          >
            {slide.cta}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="relative flex shrink-0 items-center justify-center sm:w-44">
          <div className="flex h-28 w-28 items-center justify-center rounded-[2rem] bg-gradient-to-br from-[#e7b84f] to-[#c9982f] shadow-lg sm:h-32 sm:w-32">
            <Icon className="h-12 w-12 text-[#071b3d]" strokeWidth={1.75} />
          </div>
          <div className="absolute -right-1 -top-1 flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
            <span className="text-lg">✨</span>
          </div>
        </div>
      </div>

      <div className="relative flex items-center justify-center gap-2 border-t border-white/10 px-5 py-3">
        {PROMO_SLIDES.map((s, i) => (
          <button
            key={s.id}
            type="button"
            aria-label={`Show promo ${i + 1}`}
            onClick={() => setIndex(i)}
            className={`h-2 rounded-full transition-all ${
              i === index ? 'w-6 bg-[#e7b84f]' : 'w-2 bg-white/30 hover:bg-white/50'
            }`}
          />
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
  const [greeting, setGreeting] = useState('Welcome');
  const [visibleAccountNumbers, setVisibleAccountNumbers] = useState<Record<string, boolean>>({});
  const { hidden: balancesHidden, toggle: toggleBalances } = useHiddenBalances();
  const fmt = (cents: string, currency = 'USD') =>
    balancesHidden ? MASKED_BALANCE : money(cents, currency);

  useEffect(() => {
    setGreeting(greetingForHour(new Date().getHours()));
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch<OverviewResponse>('/api/dashboard/overview')
      .then((res) => {
        if (active) {
          setData(res);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(errorMessage(dict, err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dict]);

  if (loading) {
    return (
      <div className="panel p-10 text-center text-sm font-semibold text-navy-700">
        {dict.common.loading}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="panel p-10 text-center text-sm font-semibold text-red-600" role="alert">
        {error || 'Unable to load account information.'}
      </div>
    );
  }

  const maxMonthly = Math.max(
    1,
    ...data.monthlyActivity.map((m) =>
      Math.max(Number(m.creditsCents) || 0, Number(m.debitsCents) || 0),
    ),
  );
  const totalSpend = Math.max(
    1,
    data.spendingOverview.reduce((sum, item) => sum + (Number(item.amountCents) || 0), 0),
  );
  const checkingAccounts = data.accounts.filter((a) => a.type === 'CHECKING');
  const savingsAccounts = data.accounts.filter((a) => a.type === 'SAVINGS');
  const otherAccounts = data.accounts.filter(
    (a) => a.type !== 'CHECKING' && a.type !== 'SAVINGS',
  );
  const primaryAccounts = [
    ...checkingAccounts.slice(0, 1),
    ...savingsAccounts.slice(0, 1),
    ...otherAccounts,
  ].filter(Boolean) as AccountSummary[];

  const quickActions = [
    { href: '/dashboard/transfers', label: 'Fund Wallet', icon: Wallet },
    { href: '/dashboard/transfers', label: 'Transfer', icon: ArrowLeftRight },
    { href: '/dashboard/payments', label: 'Pay bills', icon: Send },
    { href: '/dashboard/cards', label: 'Cards', icon: CreditCard },
    { href: '/dashboard/statements', label: 'Statements', icon: FileText },
    { href: '/dashboard/accounts', label: 'Accounts', icon: Building2 },
    { href: '/dashboard/security', label: 'Security', icon: ShieldCheck },
  ];

  function cleanDescription(raw: string) {
    return raw
      .replace(/^\[SANDBOX\]\s*/i, '')
      .replace(/^\[SIMULATED\]\s*/i, '')
      .replace(/^Simulated\s+/i, '')
      .replace(/;?\s*not real funds\s*/i, '')
      .replace(/\s*Sandbox\s*$/i, '')
      .replace(/\s*[?？]\s*/g, ' - ')
      .replace(/\s*[—–]\s*/g, ' - ')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  return (
    <div className="space-y-6" data-testid="dashboard-overview">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-navy-500">Account overview</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">
            {greeting}, {firstName(data.user.fullName)}
          </h1>
          <p className="mt-1 text-sm text-navy-500">Your balances and recent activity at a glance.</p>
        </div>
        <BalanceToggleButton
          hidden={balancesHidden}
          onToggle={toggleBalances}
          className="shrink-0 border-navy-200 text-navy-800 hover:bg-navy-50"
        />
      </section>

      <PromoCarousel />

      <section className="grid gap-4 lg:grid-cols-12">
        <div className="relative overflow-hidden rounded-3xl bg-[#0a2242] p-6 text-white shadow-soft sm:p-7 lg:col-span-7">
          <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#d4af5a]/10 blur-3xl" />
          <div className="relative">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-white/70">Available balance</p>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Active
              </span>
            </div>
            <p
              className="mt-3 break-words font-display text-4xl font-bold tracking-tight tabular-nums sm:text-5xl"
              data-testid="overview-available-balance"
            >
              {fmt(data.totals.availableBalanceCents, 'USD')}
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link
                href="/dashboard/transfers"
                className="inline-flex items-center gap-2 rounded-full bg-[#e7b84f] px-4 py-2.5 text-xs font-extrabold text-[#071b3d] transition hover:bg-[#f0ca70]"
              >
                <Wallet className="h-3.5 w-3.5" />
                Fund Wallet
              </Link>
              <Link
                href="/dashboard/transfers"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/15"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Transfer
              </Link>
              <Link
                href="/dashboard/transactions"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/15"
              >
                View activity
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/15 pt-5 sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-white/55">Current balance</p>
                <p className="mt-1 text-sm font-bold tabular-nums text-white">{fmt(data.totals.currentBalanceCents, 'USD')}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-white/55">Active holds</p>
                <p className="mt-1 text-sm font-bold tabular-nums text-white">{fmt(data.totals.activeHoldsCents, 'USD')}</p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-[11px] font-medium uppercase tracking-wide text-white/55">Accounts</p>
                <p className="mt-1 text-sm font-bold text-white">{data.accounts.length} linked</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
          <div className="panel flex flex-col justify-between rounded-3xl p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <ArrowDownRight className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-navy-500">Money in</p>
                <p className="text-lg font-bold tabular-nums text-navy-950">{fmt(data.totals.totalCreditsCents, 'USD')}</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-navy-500">Total credits on linked accounts</p>
          </div>
          <div className="panel flex flex-col justify-between rounded-3xl p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-700">
                <ArrowUpRight className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-navy-500">Money out</p>
                <p className="text-lg font-bold tabular-nums text-navy-950">{fmt(data.totals.totalDebitsCents, 'USD')}</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-navy-500">Total debits on linked accounts</p>
          </div>
        </div>
      </section>

      <section className="panel rounded-3xl p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-navy-950">Quick actions</h2>
          <Link href="/dashboard/transfers" className="text-xs font-bold text-[#173c70] hover:underline">
            See all
          </Link>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {quickActions.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                className="flex flex-col items-center gap-2 rounded-2xl border border-navy-100 bg-[#f8fafc] px-2 py-3 text-center transition hover:border-navy-200 hover:bg-white hover:shadow-sm"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#173c70] shadow-sm ring-1 ring-navy-100">
                  <Icon className="h-4 w-4" strokeWidth={2.2} />
                </span>
                <span className="text-[11px] font-semibold text-navy-800 sm:text-xs">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-navy-950">Your accounts</h2>
            <p className="mt-0.5 text-sm text-navy-500">Balances and account details</p>
          </div>
          <Link
            href="/dashboard/accounts"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#173c70] hover:underline"
          >
            Manage <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {primaryAccounts.length === 0 ? (
            <div className="panel rounded-3xl p-6 text-sm text-navy-500 md:col-span-2">
              No accounts are linked yet.
            </div>
          ) : (
            primaryAccounts.map((account) => {
              const isNumberVisible = Boolean(visibleAccountNumbers[account.id]);
              const Icon = account.type === 'SAVINGS' ? PiggyBank : Wallet;
              return (
                <div
                  key={account.id}
                  className="panel flex flex-col justify-between rounded-3xl p-5 transition hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#edf3fc] text-[#173c70]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-display text-base font-bold text-navy-950">
                          {account.name || accountTypeLabel(dict, account.type)}
                        </p>
                        <p className="text-xs font-medium text-navy-500">
                          {accountTypeLabel(dict, account.type)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${
                        account.status === 'ACTIVE'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {account.status}
                    </span>
                  </div>
                  <div className="mt-5 flex items-center justify-between gap-2 rounded-2xl bg-[#f1f5fb] px-3.5 py-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-navy-500">
                        Account number
                      </p>
                      <p
                        className="mt-1 font-mono text-sm font-bold tracking-wider text-navy-950"
                        dir="ltr"
                      >
                        {isNumberVisible
                          ? account.accountNumber
                          : `•••• ${String(account.accountNumber).slice(-4)}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setVisibleAccountNumbers((prev) => ({
                          ...prev,
                          [account.id]: !prev[account.id],
                        }))
                      }
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-navy-200 bg-white text-navy-700 hover:bg-navy-50"
                      aria-label={isNumberVisible ? 'Hide account number' : 'Show account number'}
                    >
                      {isNumberVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <div className="mt-5 flex items-end justify-between border-t border-navy-100 pt-4">
                    <div>
                      <p className="text-xs font-semibold text-navy-500">Available</p>
                      <p className="mt-1 text-2xl font-bold tabular-nums text-navy-950">
                        {fmt(account.availableBalanceCents, account.currency)}
                      </p>
                    </div>
                    <div className="text-end">
                      <p className="text-xs font-semibold text-navy-500">Current</p>
                      <p className="mt-1 text-sm font-bold tabular-nums text-navy-800">
                        {fmt(account.currentBalanceCents, account.currency)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4">
                    <Link
                      href="/dashboard/transfers"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0a2242] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#12305a]"
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      Fund Wallet
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-5">
        <div className="panel overflow-hidden rounded-3xl xl:col-span-3">
          <div className="flex items-center justify-between border-b border-navy-100 px-5 py-4">
            <div>
              <h2 className="font-display text-lg font-bold text-navy-950">Recent activity</h2>
              <p className="text-xs text-navy-500">Latest transactions across your accounts</p>
            </div>
            <Link href="/dashboard/transactions" className="text-xs font-bold text-[#173c70] hover:underline">
              View all
            </Link>
          </div>
          {data.recentTransactions.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-navy-500">{dict.common.noResults}</p>
          ) : (
            <ul className="divide-y divide-navy-100">
              {data.recentTransactions.slice(0, 8).map((transaction) => {
                const isCredit = transaction.direction === 'CREDIT';
                const desc = cleanDescription(transaction.description);
                const kindLabel = txKindLabel(dict, transaction.kind);
                const display = desc && /\s-\s/i.test(desc) ? desc : `${desc || kindLabel}`;
                return (
                  <li
                    key={transaction.id}
                    className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-navy-50/40"
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                        isCredit ? 'bg-emerald-50 text-emerald-700' : 'bg-navy-50 text-navy-700'
                      }`}
                    >
                      {isCredit ? (
                        <ArrowDownRight className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-navy-950">{display}</p>
                      <p className="mt-0.5 text-xs text-navy-500">
                        {date(transaction.postedAt)} · {kindLabel}
                      </p>
                    </div>
                    <p
                      className={`shrink-0 text-sm font-bold tabular-nums ${
                        isCredit ? 'text-emerald-700' : 'text-navy-950'
                      }`}
                    >
                      {isCredit ? '+' : '−'}
                      {money(transaction.amountCents, transaction.currency)}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="space-y-4 xl:col-span-2">
          <div className="panel rounded-3xl p-5">
            <h2 className="font-display text-lg font-bold text-navy-950">This month</h2>
            <p className="mt-0.5 text-xs text-navy-500">Spending by category</p>
            <div className="mt-4 space-y-4">
              {data.spendingOverview.length === 0 ? (
                <p className="py-6 text-center text-sm text-navy-500">No spending recorded this month.</p>
              ) : (
                data.spendingOverview.map((item) => {
                  const amount = Number(item.amountCents) || 0;
                  const pct = Math.min(100, Math.round((amount / totalSpend) * 100));
                  return (
                    <div key={item.kind}>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="font-semibold text-navy-800">
                          {txKindLabel(dict, item.kind)}
                        </span>
                        <span className="font-bold tabular-nums text-navy-950">
                          {fmt(item.amountCents)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-navy-100">
                        <div
                          className="h-full rounded-full bg-[#173c70]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="panel rounded-3xl p-5">
            <h2 className="font-display text-lg font-bold text-navy-950">Monthly activity</h2>
            <p className="mt-0.5 text-xs text-navy-500">Credits vs debits · last 6 months</p>
            <div className="mt-4 space-y-3">
              {data.monthlyActivity.map((m) => {
                const credits = Number(m.creditsCents) || 0;
                const debits = Number(m.debitsCents) || 0;
                const cPct = Math.min(100, Math.round((credits / maxMonthly) * 100));
                const dPct = Math.min(100, Math.round((debits / maxMonthly) * 100));
                return (
                  <div key={m.monthKey}>
                    <div className="mb-1 flex items-center justify-between text-xs font-semibold text-navy-700">
                      <span>{m.monthKey}</span>
                      <span className="tabular-nums text-navy-500">
                        +{fmt(m.creditsCents)} / −{fmt(m.debitsCents)}
                      </span>
                    </div>
                    <div className="flex h-2 gap-1 overflow-hidden rounded-full bg-navy-100">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${cPct}%` }} />
                      <div className="h-full rounded-full bg-navy-400" style={{ width: `${dPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
