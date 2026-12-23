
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
  Banknote,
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
      <div
        className="panel p-10 text-center text-sm font-semibold text-navy-700"
        data-testid="overview-loading"
      >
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

  const quickLinks = [
    {
      href: '/dashboard/transfers',
      label: dict.dash.transfers.internal,
      icon: ArrowLeftRight,
    },
    {
      href: '/dashboard/payments',
      label: dict.dash.nav.payments,
      icon: Send,
    },
    {
      href: '/dashboard/cards',
      label: dict.dash.nav.cards,
      icon: CreditCard,
    },
    {
      href: '/dashboard/statements',
      label: dict.dash.nav.statements,
      icon: FileText,
    },
    {
      href: '/dashboard/loans',
      label: dict.dash.nav.loan,
      icon: Banknote,
    },
  ];

  return (
    <div className="space-y-6" data-testid="dashboard-overview">

      {/* Welcome header */}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">

            {data.user.avatarUrl && (
              <img
                src={data.user.avatarUrl}
                alt="Profile"
                className="h-11 w-11 rounded-full object-cover ring-2 ring-gold-300"
                data-testid="overview-avatar"
              />
            )}

            <h1 className="font-display text-3xl font-bold text-navy-950">
              {dict.dash.overview.title}
            </h1>
          </div>

          <p className="mt-1 text-sm text-navy-600">
            {dict.dash.c.welcomeBack}, {data.user.fullName}
          </p>

          <LiveDateTime
            timeZone={data.user.timezone}
            testId="overview-clock"
            className="mt-1 block text-xs font-semibold tabular-nums text-navy-500"
          />
        </div>
      </div>

      {/* Available balance */}

      <div className="grid gap-5 lg:grid-cols-[1.3fr_2fr]">

        <div className="harbor-hero-bg relative overflow-hidden rounded-3xl p-6 text-white shadow-soft sm:p-7">

          <div className="flex flex-wrap items-center justify-between gap-2">

            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gold-300">
              AVAILABLE BALANCE

              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                {dict.common.active}
              </span>
            </p>

            <BalanceToggleButton
              hidden={balancesHidden}
              onToggle={toggleBalances}
              className="border-white/30 text-white hover:bg-white/10"
            />

          </div>

          <p
            className="mt-3 font-display text-4xl font-bold tabular-nums tracking-tight sm:text-[2.6rem]"
            data-testid="overview-available-balance"
          >
            {fmt(data.totals.availableBalanceCents, 'USD')}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4 text-xs text-white/80">

            <span>
              {dict.dash.c.holds}:{' '}
              <strong className="tabular-nums">
                {fmt(data.totals.activeHoldsCents, 'USD')}
              </strong>
            </span>

            {data.user.isSandbox && (
              <span className="badge bg-gold-400/20 text-gold-200">
                SIMULATED ACCOUNT
              </span>
            )}

          </div>
        </div>

        {/* Account statistics */}

        <div className="grid gap-4 sm:grid-cols-3">

          {[
            {
              label: dict.dash.overview.totalCurrent,
              value: data.totals.currentBalanceCents,
              testId: 'overview-current-balance',
            },
            {
              label: dict.dash.overview.deposits,
              value: data.totals.totalDepositsCents,
              testId: 'overview-total-deposits',
            },
            {
              label: dict.dash.overview.withdrawals,
              value: data.totals.totalWithdrawalsCents,
              testId: 'overview-total-withdrawals',
            },
          ].map((kpi) => (

            <div
              key={kpi.label}
              className="panel flex flex-col justify-between p-5"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-navy-500">
                {kpi.label}
              </p>

              <p
                className="mt-4 font-display text-2xl font-bold tabular-nums text-navy-950"
                data-testid={kpi.testId}
              >
                {fmt(kpi.value, 'USD')}
              </p>

              <p className="mt-2 text-[11px] text-navy-500">
                USD
              </p>
            </div>

          ))}

          {/* Quick links */}

          <div className="panel flex flex-col justify-between p-5 sm:col-span-3">

            <div className="flex flex-wrap items-center justify-between gap-3">

              <p className="text-xs font-bold uppercase tracking-wider text-navy-700">
                {dict.dash.overview.quick}
              </p>

              <Link
                href="/dashboard/notifications"
                className="text-xs font-bold text-navy-700 underline underline-offset-4"
              >
                {dict.dash.overview.notes} ({data.unreadNotifications})
              </Link>

            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">

              {quickLinks.map((q) => (

                <Link
                  key={q.href}
                  href={q.href}
                  className="flex items-center gap-2.5 rounded-xl bg-navy-50/80 px-3.5 py-3 text-xs font-bold text-navy-900 transition-colors hover:bg-navy-100"
                >
                  <q.icon className="h-4 w-4 shrink-0 text-gold-600" />
                  <span className="leading-tight">{q.label}</span>
                </Link>

              ))}

            </div>
          </div>

        </div>
      </div>

      {/* Accounts */}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

        {data.accounts.map((account) => (

          <div key={account.id} className="panel p-5">

            <div className="flex items-center justify-between gap-2">

              <p className="truncate font-display text-base font-bold text-navy-950">
                {account.name}
              </p>

              <span className="badge bg-navy-50 text-navy-700">
                {accountTypeLabel(dict, account.type)}
              </span>

            </div>

            <p className="mt-2 font-mono text-xs text-navy-500" dir="ltr">

              {balancesHidden
                ? '•••• ••••••••'
                : `•••• ${String(account.accountNumber).slice(-4)}`}

              {account.status === 'ACTIVE' && (
                <span className="ms-2 inline-flex items-center gap-1 align-middle font-sans text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  {dict.common.active}
                </span>
              )}

            </p>

            <div className="mt-4 flex items-end justify-between gap-3">

              <div>
                <p className="text-[11px] font-semibold text-navy-500">
                  {dict.dash.c.available}
                </p>

                <p className="mt-0.5 text-lg font-bold tabular-nums text-navy-950">
                  {fmt(account.availableBalanceCents, account.currency)}
                </p>
              </div>

              <div className="text-end">
                <p className="text-[11px] font-semibold text-navy-500">
                  {dict.dash.c.current}
                </p>

                <p className="mt-0.5 text-sm font-semibold tabular-nums text-navy-700">
                  {fmt(account.currentBalanceCents, account.currency)}
                </p>
              </div>

            </div>
          </div>

        ))}

      </div>

      {/* Monthly activity */}

      <div className="grid gap-6 lg:grid-cols-[1.5fr_minmax(0,1fr)]">

        <div className="panel p-6">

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

        {/* Spending */}

        <div className="panel p-6">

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

                      <span>
                        {txKindLabel(dict, item.kind)}
                      </span>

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

      <div className="panel overflow-hidden">

        <div className="flex items-center justify-between gap-4 border-b border-navy-100 px-6 py-4">

          <h2 className="font-display text-lg font-bold text-navy-950">
            {dict.dash.overview.recent}
          </h2>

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

                {data.recentTransactions.map((transaction) => {

                  const isCredit = transaction.direction === 'CREDIT';

                  const value = isCredit
                    ? transaction.creditCents || transaction.amountCents
                    : transaction.debitCents || transaction.amountCents;

                  return (

                    <tr key={transaction.id} className="hover:bg-navy-50/30">

                      <td className="whitespace-nowrap px-6 py-3.5 text-navy-600">
                        {date(transaction.postedAt)}
                      </td>

                      <td className="max-w-[280px] truncate px-4 py-3.5 font-semibold text-navy-900">

                        {transaction.description}

                        {transaction.isSandbox && (
                          <span className="ms-2 rounded bg-gold-100 px-1.5 py-0.5 text-[9px] font-bold text-gold-800">
                            SIMULATED
                          </span>
                        )}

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

                          {isCredit
                            ? <ArrowUpRight className="h-3.5 w-3.5" />
                            : <ArrowDownRight className="h-3.5 w-3.5" />}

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

      </div>

    </div>
  );
}
