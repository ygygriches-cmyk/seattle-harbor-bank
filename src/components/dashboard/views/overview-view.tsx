
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
  ShieldCheck,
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
  monthlyActivity: Array<{
    monthKey: string;
    creditsCents: string;
    debitsCents: string;
  }>;
  spendingOverview: Array<{
    kind: string;
    amountCents: string;
  }>;
  recentTransactions: TxItem[];
  unreadNotifications: number;
}

function GreetingClock({ fullName }: { fullName: string }) {
  const [clock, setClock] = useState<{
    greeting: string;
    dateTime: string;
  } | null>(null);

  useEffect(() => {
    const update = () => {
      const now = new Date();
      const hour = now.getHours();

      const greeting =
        hour < 12
          ? 'Good morning'
          : hour < 17
            ? 'Good afternoon'
            : 'Good evening';

      const dateTime = new Intl.DateTimeFormat(undefined, {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
      }).format(now);

      setClock({ greeting, dateTime });
    };

    update();
    const timer = window.setInterval(update, 1000);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="min-w-0">
      <p className="font-display text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">
        {clock
          ? `${clock.greeting}, ${fullName}`
          : `Welcome, ${fullName}`}
      </p>

      <p className="mt-1 text-xs font-medium leading-relaxed text-navy-600 sm:text-sm">
        {clock?.dateTime || 'Loading local date and time…'}
      </p>
    </div>
  );
}

export default function OverviewView() {
  const router = useRouter();
  const { dict, money, date } = useApp();

  const [data, setData] = useState<OverviewResponse | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [promoIndex, setPromoIndex] = useState(0);

  const promotions = [
    { title: 'Seattle Harbor Bank', description: 'Banking made simple, secure and convenient.' },
    { title: 'Digital Best Bank Ever', description: 'Experience the future of digital banking.' },
    { title: 'Your Money, Your Control', description: 'Manage your finances anytime, anywhere.' },
    { title: 'Bank Smarter, Live Better', description: 'A better digital banking experience.' },
  ];

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPromoIndex((current) => (current + 1) % promotions.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, []);

  const [visibleAccountNumbers, setVisibleAccountNumbers] = useState<
    Record<string, boolean>
  >({});

  const {
    hidden: balancesHidden,
    toggle: toggleBalances,
  } = useHiddenBalances();

  const fmt = (cents: string, currency = 'USD') =>
    balancesHidden ? MASKED_BALANCE : money(cents, currency);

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
      <div
        className="panel p-10 text-center text-sm font-semibold text-red-600"
        role="alert"
      >
        {error || 'Unable to load account information.'}
      </div>
    );
  }

  const maxMonthly = Math.max(
    1,
    ...data.monthlyActivity.map((m) =>
      Math.max(
        Number(m.creditsCents) || 0,
        Number(m.debitsCents) || 0,
      ),
    ),
  );

  const totalSpend = Math.max(
    1,
    data.spendingOverview.reduce(
      (sum, item) => sum + (Number(item.amountCents) || 0),
      0,
    ),
  );

  const checkingAccounts = data.accounts.filter(
    (account) => account.type === 'CHECKING',
  );

  const savingsAccounts = data.accounts.filter(
    (account) => account.type === 'SAVINGS',
  );

  const otherAccounts = data.accounts.filter(
    (account) =>
      account.type !== 'CHECKING' &&
      account.type !== 'SAVINGS',
  );

  const quickLinks = [
    {
      href: '/dashboard/transfers',
      label: 'Transfers',
      icon: ArrowLeftRight,
    },
    {
      href: '/dashboard/payments',
      label: 'Payments',
      icon: Send,
    },
    {
      href: '/dashboard/cards',
      label: 'Cards',
      icon: CreditCard,
    },
    {
      href: '/dashboard/statements',
      label: 'Statements',
      icon: FileText,
    },
  ];

  const renderAccountCard = (
    account: AccountSummary | undefined,
    title: string,
    Icon: typeof Wallet,
  ) => {
    if (!account) {
      return (
        <div className="panel flex min-h-64 flex-col justify-center rounded-2xl p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-50 text-navy-700">
            <Icon className="h-6 w-6" />
          </div>

          <h3 className="mt-5 font-display text-xl font-bold text-navy-950">
            {title}
          </h3>

          <p className="mt-2 text-sm text-navy-500">
            This account is not available yet.
          </p>
        </div>
      );
    }

    const isNumberVisible = Boolean(visibleAccountNumbers[account.id]);

    return (
      <div className="panel flex min-w-0 flex-col justify-between rounded-2xl p-5 sm:p-6">
        <div>
          <div className="flex items-center justify-between gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#edf3fc] text-[#173c70]">
              <Icon className="h-6 w-6" />
            </div>

            <span
              className={`rounded-full px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider ${
                account.status === 'ACTIVE'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              {account.status}
            </span>
          </div>

          <h3 className="mt-6 font-display text-xl font-bold text-navy-950 sm:text-2xl">
            {title}
          </h3>

          <div className="mt-4 flex min-w-0 items-center justify-between gap-2 rounded-2xl bg-[#f1f5fb] p-3 sm:p-4">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-navy-600">
                Account Number
              </p>

              <p
                className="mt-2 break-all font-mono text-sm font-bold tracking-wider text-navy-950 sm:text-base"
                dir="ltr"
              >
                {isNumberVisible ? account.accountNumber : '•••• ••••••'}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                setVisibleAccountNumbers((previous) => ({
                  ...previous,
                  [account.id]: !previous[account.id],
                }))
              }
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-navy-200 bg-white text-navy-800 transition hover:bg-navy-50"
              aria-label={
                isNumberVisible
                  ? 'Hide account number'
                  : 'Show account number'
              }
            >
              {isNumberVisible ? (
                <EyeOff className="h-5 w-5" />
              ) : (
                <Eye className="h-5 w-5" />
              )}
            </button>
          </div>

          <p className="mt-4 text-xs font-semibold text-navy-600">
            {accountTypeLabel(dict, account.type)}
          </p>
        </div>

        <div className="mt-6 border-t border-navy-100 pt-5">
          <p className="text-xs font-semibold text-navy-600">
            Available Balance
          </p>

          <p className="mt-2 break-words font-display text-3xl font-bold tabular-nums text-navy-950">
            {fmt(account.availableBalanceCents, account.currency)}
          </p>

          <p className="mt-4 text-xs text-navy-600">
            Current Balance:{' '}
            <strong className="tabular-nums text-navy-900">
              {fmt(account.currentBalanceCents, account.currency)}
            </strong>
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-7" data-testid="dashboard-overview">

      {/* Greeting: profile picture stays in the header only */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <GreetingClock fullName={data.user.fullName} />

        <BalanceToggleButton
          hidden={balancesHidden}
          onToggle={toggleBalances}
          className="shrink-0 border-navy-200 text-navy-800 hover:bg-navy-50"
        />
      </section>

      {/* Main balance card */}
      <section className="relative overflow-hidden rounded-3xl bg-[#0c1e3d] p-6 text-white shadow-soft sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/5 blur-3xl" />

        <div className="relative">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-white/75">
              Total Available Balance
            </p>

            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1.5 text-xs font-bold text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              {dict.common.active}
            </span>
          </div>

          <p
            className="mt-4 break-words font-display text-4xl font-bold tracking-tight tabular-nums sm:text-5xl"
            data-testid="overview-available-balance"
          >
            {fmt(data.totals.availableBalanceCents, 'USD')}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/dashboard/accounts" className="inline-flex items-center gap-2 rounded-xl bg-[#e7b84f] px-5 py-3 text-sm font-extrabold text-[#071b3d] shadow-lg transition hover:bg-[#f0ca70]">
              <Wallet className="h-4 w-4" /> Fund Wallet
            </Link>
            <Link href="/dashboard/transactions" className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/15">
              View activity <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-7 grid gap-4 border-t border-white/15 pt-5 sm:grid-cols-2">
            <div>
              <p className="text-xs text-white/65">
                Total Current Balance
              </p>
              <p className="mt-1 text-sm font-bold text-white">
                {fmt(data.totals.currentBalanceCents, 'USD')}
              </p>
            </div>

            <div>
              <p className="text-xs text-white/65">
                Active Holds
              </p>
              <p className="mt-1 text-sm font-bold text-white">
                {fmt(data.totals.activeHoldsCents, 'USD')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Quick actions */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {quickLinks.map((item) => {
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className="panel flex min-h-[112px] flex-col items-center justify-center gap-3 rounded-2xl p-4 text-center text-navy-900 transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <Icon className="h-8 w-8 text-[#173c70]" strokeWidth={2.2} />
              <span className="text-xs font-semibold sm:text-sm">
                {item.label}
              </span>
            </Link>
          );
        })}
      </section>

      {/* Accounts */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-navy-950">
              Your Accounts
            </h2>
            <p className="mt-1 text-sm text-navy-500">
              View your account balances and account details.
            </p>
          </div>

          <Link
            href="/dashboard/accounts"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#173c70] hover:underline"
          >
            View accounts <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {renderAccountCard(
            checkingAccounts[0],
            'Checking Account',
            Wallet,
          )}

          {renderAccountCard(
            savingsAccounts[0],
            'Savings Account',
            PiggyBank,
          )}
        </div>

        {otherAccounts.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {otherAccounts.map((account) => (
              <div key={account.id} className="panel rounded-2xl p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-navy-950">
                    {account.name}
                  </h3>
                  <span className="badge bg-navy-50 text-navy-700">
                    {account.status}
                  </span>
                </div>

                <p className="mt-3 font-mono text-xs text-navy-500">
                  •••• {String(account.accountNumber).slice(-4)}
                </p>

                <p className="mt-4 text-xs text-navy-500">
                  Available Balance
                </p>

                <p className="mt-1 text-xl font-bold tabular-nums text-navy-950">
                  {fmt(account.availableBalanceCents, account.currency)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Rotating brand message — one message at a time */}
      <section
        aria-live="polite"
        aria-atomic="true"
        className="relative overflow-hidden rounded-3xl bg-[#0a2242] p-6 text-white shadow-soft sm:p-8"
      >
        <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-[#d4af5a]/15 blur-3xl" />
        <div className="relative flex min-h-[112px] items-center justify-between gap-5">
          <div key={promoIndex} className="min-w-0 animate-[harbor-promo-in_550ms_ease-out_both]">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#e7b84f]">
              Seattle Harbor Bank
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {promotions[promoIndex].title}
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
              {promotions[promoIndex].description}
            </p>
          </div>
          <div className="hidden shrink-0 gap-1.5 sm:flex" aria-hidden="true">
            {promotions.map((item, index) => (
              <span key={item.title} className={`h-1.5 rounded-full transition-all duration-300 ${index === promoIndex ? 'w-7 bg-[#e7b84f]' : 'w-1.5 bg-white/30'}`} />
            ))}
          </div>
        </div>
      </section>

      {/* Savings promotion */}
      <Link
        href="/dashboard/savings"
        className="group relative flex flex-col justify-between gap-5 overflow-hidden rounded-3xl bg-[#eaf1fb] p-6 transition hover:bg-[#e2ecfa] sm:flex-row sm:items-center sm:p-8"
      >
        <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-white/60 blur-2xl" />

        <div className="relative flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-[#173c70] shadow-sm">
            <PiggyBank className="h-7 w-7" />
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#355784]">
              Savings
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-navy-950 sm:text-2xl">
              Make room for your next goal.
            </h2>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-navy-600">
              Explore your savings account and keep track of your savings activity.
            </p>
          </div>
        </div>

        <span className="relative inline-flex shrink-0 items-center gap-2 self-start rounded-xl bg-[#173c70] px-5 py-3 text-xs font-bold text-white transition group-hover:bg-[#0c1e3d] sm:self-center">
          View savings <ArrowRight className="h-4 w-4" />
        </span>
      </Link>

      {/* Sandbox disclosure */}
      {data.user.isSandbox && (
        <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <p>
            Sandbox environment: account balances and transactions shown here
            are simulated and are not real deposits or withdrawable funds.
          </p>
        </div>
      )}

      {/* Account statistics */}
      <section
        id="account-statistics"
        className="grid scroll-mt-24 gap-4 sm:grid-cols-3"
      >
        <div className="panel rounded-2xl p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-navy-500">
            {dict.dash.overview.totalCurrent}
          </p>
          <p className="mt-3 font-display text-2xl font-bold tabular-nums text-navy-950">
            {fmt(data.totals.currentBalanceCents, 'USD')}
          </p>
        </div>

        <div className="panel rounded-2xl p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-navy-500">
            {dict.dash.overview.deposits}
          </p>
          <p className="mt-3 font-display text-2xl font-bold tabular-nums text-navy-950">
            {fmt(data.totals.totalDepositsCents, 'USD')}
          </p>
        </div>

        <div className="panel rounded-2xl p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-navy-500">
            {dict.dash.overview.withdrawals}
          </p>
          <p className="mt-3 font-display text-2xl font-bold tabular-nums text-navy-950">
            {fmt(data.totals.totalWithdrawalsCents, 'USD')}
          </p>
        </div>
      </section>

      {/* Monthly activity and spending */}
      <div className="grid gap-6 lg:grid-cols-[1.5fr_minmax(0,1fr)]">
        <div className="panel rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-navy-950">
            {dict.dash.overview.monthly}
          </h2>

          <div className="mt-6 w-full overflow-hidden">
            <svg
              viewBox="0 0 560 210"
              className="h-52 w-full"
              role="img"
              aria-label={dict.dash.overview.monthly}
              data-testid="monthly-chart"
            >
              <line
                x1="20"
                y1="180"
                x2="545"
                y2="180"
                stroke="#d8e6f7"
                strokeWidth="1.5"
              />

              {data.monthlyActivity.map((month, i) => {
                const cx = 36 + i * 86;

                const creditHeight = Math.round(
                  (Number(month.creditsCents || 0) / maxMonthly) * 140,
                );

                const debitHeight = Math.round(
                  (Number(month.debitsCents || 0) / maxMonthly) * 140,
                );

                return (
                  <g key={month.monthKey}>
                    <rect
                      x={cx}
                      y={180 - creditHeight}
                      width="24"
                      height={creditHeight}
                      rx="4"
                      fill="#0a2242"
                    />
                    <rect
                      x={cx + 27}
                      y={180 - debitHeight}
                      width="24"
                      height={debitHeight}
                      rx="4"
                      fill="#d4af5a"
                    />
                    <text
                      x={cx + 25}
                      y="200"
                      textAnchor="middle"
                      fontSize="10"
                      fill="#54657f"
                      fontWeight="600"
                    >
                      {month.monthKey.slice(5)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mt-2 flex flex-wrap gap-5 text-xs font-semibold text-navy-700">
            <span className="inline-flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-navy-900" />
              {dict.dash.overview.credits}
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-gold-400" />
              {dict.dash.overview.debits}
            </span>
          </div>
        </div>

        <div className="panel rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-navy-950">
            {dict.dash.overview.spending}
          </h2>

          {data.spendingOverview.length === 0 ? (
            <p className="mt-6 text-xs text-navy-500">
              {dict.common.noResults}
            </p>
          ) : (
            <ul className="mt-5 space-y-4">
              {data.spendingOverview.map((item) => {
                const percentage = Math.min(
                  100,
                  Math.round(
                    ((Number(item.amountCents) || 0) / totalSpend) * 100,
                  ),
                );

                return (
                  <li key={item.kind}>
                    <div className="flex items-center justify-between text-xs font-semibold text-navy-800">
                      <span>{txKindLabel(dict, item.kind)}</span>
                      <span className="tabular-nums">
                        {money(item.amountCents)}
                      </span>
                    </div>

                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-navy-50">
                      <div
                        className="h-full rounded-full bg-gold-500"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Recent transactions */}
      <section className="panel overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-navy-100 px-6 py-5">
          <div>
            <h2 className="font-display text-lg font-bold text-navy-950">
              {dict.dash.overview.recent}
            </h2>
            <p className="mt-1 text-xs text-navy-500">
              Your latest account activity
            </p>
          </div>

          <Link
            href="/dashboard/transactions"
            className="text-xs font-bold text-navy-700 hover:text-navy-950"
          >
            {dict.common.viewAll}
          </Link>
        </div>

        {data.recentTransactions.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-navy-600">
            {dict.dash.tx.empty}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-navy-50/60 text-navy-600">
                <tr>
                  <th className="px-6 py-3 font-bold">{dict.common.date}</th>
                  <th className="px-4 py-3 font-bold">{dict.common.description}</th>
                  <th className="px-4 py-3 font-bold">{dict.common.type}</th>
                  <th className="px-6 py-3 text-end font-bold">{dict.common.amount}</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-navy-50">
                {data.recentTransactions.slice(0, 20).map((transaction) => {
                  const isCredit = transaction.direction === 'CREDIT';

                  const value = isCredit
                    ? transaction.creditCents || transaction.amountCents
                    : transaction.debitCents || transaction.amountCents;

                  // Keep internal fixture wording out of the description.
                  const cleanDescription = transaction.description
                    .replace(/^\[SIMULATED\]\s*/i, '')
                    .replace(/^Simulated\s+/i, '')
                    .replace(/;?\s*not real funds\s*/i, '')
                    .replace(/\s*Sandbox\s*$/i, '')
                    .replace(/^(?:debit|credit)\s+\d+\s+—\s*/i, '')
                    .trim();
                  const kindLabel = txKindLabel(dict, transaction.kind);
                  const displayDescription = /\s—\s/i.test(cleanDescription)
                    ? cleanDescription
                    : `${cleanDescription} — ${kindLabel}`;

                  return (
                    <tr
                      key={transaction.id}
                      onClick={() => router.push(`/dashboard/transactions/${encodeURIComponent(transaction.id)}`)}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); router.push(`/dashboard/transactions/${encodeURIComponent(transaction.id)}`); } }}
                      tabIndex={0}
                      role="link"
                      aria-label={`View details for ${displayDescription}`}
                      className="cursor-pointer hover:bg-navy-50/30 focus:bg-navy-50/50 focus:outline-none"
                    >
                      <td className="whitespace-nowrap px-6 py-3.5 text-navy-600">
                        {date(transaction.postedAt)}
                      </td>
                      <td className="max-w-[280px] px-4 py-3.5 font-semibold text-navy-900">
                        <span className="block truncate">{displayDescription}</span>
                      </td>
<td className="px-4 py-3.5 text-navy-600">
                        {txKindLabel(dict, transaction.kind)}
                      </td>
                      <td
                        className={`whitespace-nowrap px-6 py-3.5 text-end font-bold tabular-nums ${
                          isCredit ? 'text-emerald-700' : 'text-navy-950'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          {isCredit ? (
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowDownRight className="h-3.5 w-3.5" />
                          )}
                          {isCredit ? '+' : '-'}
                          {money(value, transaction.currency)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
