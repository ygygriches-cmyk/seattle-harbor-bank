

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
  Home,
  ChartNoAxesColumn,
  Grid2X2,
  UserRound,
  X,
  Bell,
} from 'lucide-react';

import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';
import {
  accountTypeLabel,
  txKindLabel,
  type AccountSummary,
  type TxItem,
} from '../shared';
import { LiveDateTime } from '@/components/live-datetime';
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

export default function OverviewView() {
  const { dict, money, date } = useApp();

  const [data, setData] = useState<OverviewResponse | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [accountNumbersVisible, setAccountNumbersVisible] = useState<
    Record<string, boolean>
  >({});

  const [appsMenuOpen, setAppsMenuOpen] = useState(false);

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
    assignedNumber: string,
  ) => {
    const visible = account
      ? Boolean(accountNumbersVisible[account.id])
      : false;

    // Prefer the account number stored on the actual account record.
    const accountNumber = account?.accountNumber || assignedNumber;

    return (
      <div className="panel flex min-w-0 flex-col justify-between rounded-3xl border border-[#d9e6f7] bg-white p-5 shadow-sm sm:p-7">
        <div>
          <div className="flex items-center justify-between gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#edf3fb] text-[#102e56]">
              <Icon className="h-7 w-7" />
            </div>

            {account ? (
              <span
                className={`rounded-full px-4 py-2 text-xs font-extrabold uppercase tracking-wide ${
                  account.status === 'ACTIVE'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                {account.status}
              </span>
            ) : (
              <span className="rounded-full bg-amber-50 px-4 py-2 text-xs font-bold text-amber-700">
                NOT AVAILABLE
              </span>
            )}
          </div>

          <h3 className="mt-7 font-display text-2xl font-bold text-navy-950">
            {title}
          </h3>

          {account && (
            <>
              <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-[#f1f5fb] p-4 sm:p-5">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#2860a2]">
                    Account Number
                  </p>

                  <p
                    className="mt-2 break-all font-mono text-base font-bold tracking-widest text-navy-950"
                    dir="ltr"
                  >
                    {visible
                      ? accountNumber
                      : '•••• ••••••'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setAccountNumbersVisible((previous) => ({
                      ...previous,
                      [account.id]: !previous[account.id],
                    }))
                  }
                  className="shrink-0 rounded-xl border border-[#b8d0ef] bg-white p-3 text-[#173c6b] transition hover:bg-[#eaf1fa]"
                  aria-label={
                    visible
                      ? 'Hide account number'
                      : 'Show account number'
                  }
                  title={
                    visible
                      ? 'Hide account number'
                      : 'Show account number'
                  }
                >
                  {visible ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>

              <span className="mt-4 inline-block text-sm font-semibold text-[#2860a2]">
                {accountTypeLabel(dict, account.type)}
              </span>
            </>
          )}
        </div>

        <div className="mt-7 border-t border-[#d9e6f7] pt-5">
          <p className="text-sm font-semibold text-[#2860a2]">
            Available Balance
          </p>

          <p className="mt-2 break-words font-display text-3xl font-bold tabular-nums text-navy-950">
            {account
              ? fmt(account.availableBalanceCents, account.currency)
              : '—'}
          </p>

          {account && (
            <p className="mt-4 text-sm text-[#2860a2]">
              Current Balance:{' '}
              <strong className="font-bold tabular-nums text-navy-900">
                {fmt(account.currentBalanceCents, account.currency)}
              </strong>
            </p>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="space-y-7 pb-32"
      data-testid="dashboard-overview"
    >
      {/* Overview heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {data.user.avatarUrl && (
            <img
              src={data.user.avatarUrl}
              alt="Profile"
              className="h-14 w-14 rounded-full object-cover ring-2 ring-gold-300"
            />
          )}

          <div>
            <p className="text-sm font-extrabold uppercase tracking-wider text-[#956b24]">
              Overview
            </p>

            <h1 className="font-display text-2xl font-bold text-navy-950">
              {data.user.fullName}
            </h1>

            <LiveDateTime
              timeZone={data.user.timezone}
              testId="overview-clock"
              className="mt-1 block text-sm font-semibold tabular-nums text-[#2860a2]"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/notifications"
            aria-label="Notifications"
            className="relative rounded-xl border border-navy-200 bg-white p-3 text-navy-800 hover:bg-navy-50"
          >
            <Bell className="h-5 w-5" />

            {data.unreadNotifications > 0 && (
              <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#c79a39] px-1 text-[10px] font-bold text-navy-950">
                {data.unreadNotifications}
              </span>
            )}
          </Link>

          <BalanceToggleButton
            hidden={balancesHidden}
            onToggle={toggleBalances}
            className="border-navy-200 text-navy-800 hover:bg-navy-50"
          />
        </div>
      </div>

      {/* Main available balance */}
      <section className="relative overflow-hidden rounded-3xl bg-[#071d3d] p-6 text-white shadow-soft sm:p-8">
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

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-5 text-xs text-white/75">
            <span>
              Total Current Balance:{' '}
              <strong className="text-white">
                {fmt(data.totals.currentBalanceCents, 'USD')}
              </strong>
            </span>

            <span>
              Active Holds:{' '}
              <strong className="text-white">
                {fmt(data.totals.activeHoldsCents, 'USD')}
              </strong>
            </span>
          </div>
        </div>
      </section>

      {/* Four quick action tiles */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {quickLinks.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="flex min-h-[130px] flex-col items-center justify-center gap-3 rounded-3xl border border-[#dce6f4] bg-white px-3 py-5 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <item.icon className="h-9 w-9 text-[#123e78]" />

            <span className="text-sm font-semibold text-[#102e56]">
              {item.label}
            </span>
          </Link>
        ))}
      </section>

      {/* Checking and savings accounts */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold text-navy-950">
            Your Accounts
          </h2>

          <p className="mt-1 text-sm text-navy-500">
            View your account balances and account details.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {renderAccountCard(
            checkingAccounts[0],
            'Checking Account',
            Wallet,
            '8472916035',
          )}

          {renderAccountCard(
            savingsAccounts[0],
            'Savings Account',
            PiggyBank,
            '6295184072',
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

      {/* Sandbox disclosure */}
      {data.user.isSandbox && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
          Sandbox environment: account balances and transactions shown here
          are simulated and are not real deposits or withdrawable funds.
        </div>
      )}

      {/* Account statistics */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="panel rounded-2xl p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-navy-500">
            {dict.dash.overview.totalCurrent}
          </p>

          <p
            className="mt-3 font-display text-2xl font-bold tabular-nums text-navy-950"
            data-testid="overview-current-balance"
          >
            {fmt(data.totals.currentBalanceCents, 'USD')}
          </p>
        </div>

        <div className="panel rounded-2xl p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-navy-500">
            {dict.dash.overview.deposits}
          </p>

          <p
            className="mt-3 font-display text-2xl font-bold tabular-nums text-navy-950"
            data-testid="overview-total-deposits"
          >
            {fmt(data.totals.totalDepositsCents, 'USD')}
          </p>
        </div>

        <div className="panel rounded-2xl p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-navy-500">
            {dict.dash.overview.withdrawals}
          </p>

          <p
            className="mt-3 font-display text-2xl font-bold tabular-nums text-navy-950"
            data-testid="overview-total-withdrawals"
          >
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
                  <th className="px-6 py-3 font-bold">
                    {dict.common.date}
                  </th>

                  <th className="px-4 py-3 font-bold">
                    {dict.common.description}
                  </th>

                  <th className="px-4 py-3 font-bold">
                    {dict.common.type}
                  </th>

                  <th className="px-6 py-3 text-end font-bold">
                    {dict.common.amount}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-navy-50">
                {data.recentTransactions.slice(0, 20).map((transaction) => {
                  const isCredit = transaction.direction === 'CREDIT';

                  const value = isCredit
                    ? transaction.creditCents || transaction.amountCents
                    : transaction.debitCents || transaction.amountCents;

                  return (
                    <tr
                      key={transaction.id}
                      className="hover:bg-navy-50/30"
                    >
                      <td className="whitespace-nowrap px-6 py-3.5 text-navy-600">
                        {date(transaction.postedAt)}
                      </td>

                      <td className="max-w-[280px] truncate px-4 py-3.5 font-semibold text-navy-900">
                        {transaction.description}
                      </td>

                      <td className="px-4 py-3.5 text-navy-600">
                        {txKindLabel(dict, transaction.kind)}
                      </td>

                      <td
                        className={`whitespace-nowrap px-6 py-3.5 text-end font-bold tabular-nums ${
                          isCredit
                            ? 'text-emerald-700'
                            : 'text-navy-950'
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

      {/* Apps menu opened by the centre button */}
      {appsMenuOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 px-4 pb-28 md:hidden"
          onClick={() => setAppsMenuOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-navy-950">
                All Services
              </h2>

              <button
                type="button"
                onClick={() => setAppsMenuOpen(false)}
                aria-label="Close apps menu"
                className="rounded-full bg-navy-50 p-2 text-navy-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {quickLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setAppsMenuOpen(false)}
                  className="flex items-center gap-3 rounded-2xl bg-navy-50 p-4 text-sm font-semibold text-navy-900"
                >
                  <item.icon className="h-5 w-5 text-[#b58a36]" />
                  {item.label}
                </Link>
              ))}

              <Link
                href="/dashboard/transactions"
                onClick={() => setAppsMenuOpen(false)}
                className="flex items-center gap-3 rounded-2xl bg-navy-50 p-4 text-sm font-semibold text-navy-900"
              >
                <ChartNoAxesColumn className="h-5 w-5 text-[#b58a36]" />
                Statistics
              </Link>

              <Link
                href="/dashboard/profile"
                onClick={() => setAppsMenuOpen(false)}
                className="flex items-center gap-3 rounded-2xl bg-navy-50 p-4 text-sm font-semibold text-navy-900"
              >
                <UserRound className="h-5 w-5 text-[#b58a36]" />
                Profile
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Full-width premium bottom navigation */}
      <nav
        aria-label="Main navigation"
        className="fixed bottom-0 left-0 right-0 z-50 rounded-t-[34px] bg-[#071d3d] px-3 pt-5 pb-[max(env(safe-area-inset-bottom),12px)] text-white shadow-[0_-8px_25px_rgba(7,29,61,0.2)] md:hidden"
      >
        <div className="mx-auto flex w-full max-w-xl items-end justify-between">

          <Link
            href="/dashboard"
            className="flex flex-1 flex-col items-center gap-1 text-[#e2b64f]"
          >
            <Home className="h-8 w-8" />
            <span className="text-sm font-semibold">Home</span>
            <span className="mt-2 h-1 w-full max-w-[72px] rounded-full bg-[#e2b64f]" />
          </Link>

          <Link
            href="/dashboard/transactions"
            className="flex flex-1 flex-col items-center gap-1 text-white"
          >
            <ChartNoAxesColumn className="h-8 w-8" />
            <span className="text-sm font-semibold">Stats</span>
          </Link>

          <button
            type="button"
            onClick={() => setAppsMenuOpen((open) => !open)}
            aria-label="Open apps menu"
            aria-expanded={appsMenuOpen}
            className="-mt-10 flex h-[82px] w-[82px] shrink-0 items-center justify-center rounded-full border-[6px] border-[#071d3d] bg-[#e2b64f] text-[#071d3d] shadow-lg"
          >
            {appsMenuOpen ? (
              <X className="h-10 w-10" />
            ) : (
              <Grid2X2 className="h-10 w-10" />
            )}
          </button>

          <Link
            href="/dashboard/cards"
            className="flex flex-1 flex-col items-center gap-1 text-white"
          >
            <CreditCard className="h-8 w-8" />
            <span className="text-sm font-semibold">Cards</span>
          </Link>

          <Link
            href="/dashboard/profile"
            className="flex flex-1 flex-col items-center gap-1 text-white"
          >
            <UserRound className="h-8 w-8" />
            <span className="text-sm font-semibold">Profile</span>
          </Link>

        </div>
      </nav>
    </div>
  );
}
