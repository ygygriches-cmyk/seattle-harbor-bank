'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Landmark,
  ArrowLeftRight,
  Send,
  CreditCard,
  PiggyBank,
  Users,
  FileText,
  Bell,
  UserCircle,
  ShieldCheck,
  LifeBuoy,
  Banknote,
  Menu,
  X,
  LogOut,
  ListOrdered,
  AlertTriangle,
} from 'lucide-react';
import { BrandLogo } from '@/components/logo';
import { LanguageCountryPickers } from '@/components/language-country';
import { useApp } from '@/components/app-provider';
import { apiFetch } from '@/lib/client-api';
import { LiveDateTime } from '@/components/live-datetime';

export function DashboardShell({ children }: { children: ReactNode }) {
  const { dict } = useApp();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userInfo, setUserInfo] = useState<{ fullName?: string; isSandbox?: boolean; avatarAssetId?: string | null; timezone?: string } | null>(null);
  const [unread, setUnread] = useState(0);

  const loadShellInfo = useCallback(async () => {
    try {
      const sess = await apiFetch<{ authenticated: boolean; user?: { fullName: string; isSandbox: boolean; avatarAssetId?: string | null; timezone?: string } }>('/api/auth/session');
      if (!sess.authenticated) {
        window.location.assign('/login');
        return;
      }
      setUserInfo(sess.user || null);
      const notif = await apiFetch<{ unreadCount: number }>('/api/notifications');
      setUnread(notif.unreadCount || 0);
    } catch {
      // Middleware and page-level calls handle unauthorized redirects.
    }
  }, []);

  useEffect(() => {
    void loadShellInfo();
  }, [loadShellInfo, pathname]);

  useEffect(() => {
    const handler = () => void loadShellInfo();
    window.addEventListener('shb:shell-refresh', handler);
    return () => window.removeEventListener('shb:shell-refresh', handler);
  }, [loadShellInfo]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen]);

  const items = [
    { href: '/dashboard', label: dict.dash.nav.overview, icon: LayoutDashboard, exact: true },
    { href: '/dashboard/accounts', label: dict.dash.nav.accounts, icon: Landmark },
    { href: '/dashboard/transactions', label: dict.dash.nav.transactions, icon: ListOrdered },
    { href: '/dashboard/transfers', label: dict.dash.nav.transfers, icon: ArrowLeftRight },
    { href: '/dashboard/payments', label: dict.dash.nav.payments, icon: Send },
    { href: '/dashboard/cards', label: dict.dash.nav.cards, icon: CreditCard },
    { href: '/dashboard/savings', label: dict.dash.nav.savings, icon: PiggyBank },
    { href: '/dashboard/beneficiaries', label: dict.dash.nav.beneficiaries, icon: Users },
    { href: '/dashboard/statements', label: dict.dash.nav.statements, icon: FileText },
    { href: '/dashboard/notifications', label: dict.dash.nav.notifications, icon: Bell },
    { href: '/dashboard/profile', label: dict.dash.nav.profile, icon: UserCircle },
    { href: '/dashboard/security', label: dict.dash.nav.security, icon: ShieldCheck },
    { href: '/dashboard/loans', label: dict.dash.nav.loan, icon: Banknote },
    { href: '/dashboard/support', label: dict.dash.nav.support, icon: LifeBuoy },
  ];

  async function logout() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST', body: {} });
    } catch {
      // Continue to the homepage even if the session already expired.
    }
    window.location.assign('/');
  }

  const navContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="border-b border-navy-100 px-5 py-5">
        <BrandLogo />
      </div>
      <nav aria-label={dict.dash.nav.overview} className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {items.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`nav-link ${active ? 'nav-link-active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
              {item.href === '/dashboard/notifications' && unread > 0 && (
                <span className={`ms-auto rounded-full px-2 py-0.5 text-[10px] font-bold ${active ? 'bg-gold-400 text-navy-950' : 'bg-gold-100 text-gold-800'}`}>
                  {unread}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-navy-100 p-3">
        <button type="button" onClick={logout} className="nav-link w-full text-start" data-testid="dashboard-logout">
          <LogOut className="h-4 w-4 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
          <span>{dict.dash.nav.logout}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f7f6f2] text-navy-950">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 border-e border-navy-100 bg-white lg:block">
        {navContent()}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <div
            id="dashboard-mobile-nav"
            data-testid="dashboard-mobile-nav"
            role="dialog"
            aria-modal="true"
            aria-label={dict.nav.openMenu}
            className="absolute inset-y-0 start-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl"
          >
            <div className="flex items-center justify-end border-b border-navy-100 px-3 py-2">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={dict.common.close}
                className="rounded-lg p-2 text-navy-700 hover:bg-navy-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {navContent(() => setMobileOpen(false))}
            </div>
          </div>
        </div>
      )}

      <div className="lg:ps-64">
        <header className="sticky top-0 z-20 border-b border-navy-100 bg-white/95 backdrop-blur">
          <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                data-testid="dashboard-menu-btn"
                aria-expanded={mobileOpen}
                aria-controls="dashboard-mobile-nav"
                aria-label={dict.nav.openMenu}
                onClick={() => setMobileOpen(true)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-navy-200 bg-white text-navy-900 hover:bg-navy-50 lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="flex min-w-0 items-center gap-3">
                {userInfo?.avatarAssetId ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/api/profile/avatar/${userInfo.avatarAssetId}`}
                    alt=""
                    className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-gold-300"
                    data-testid="shell-avatar"
                  />
                ) : null}
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold uppercase tracking-wider text-gold-700">
                    {dict.dash.nav.overview}
                  </p>
                  <p className="truncate text-sm font-bold text-navy-900">
                    {userInfo?.fullName || dict.brand.name}
                  </p>
                  <LiveDateTime timeZone={userInfo?.timezone} testId="shell-clock" className="block truncate text-[11px] font-medium tabular-nums text-navy-500" />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <LanguageCountryPickers compact />
              <Link
                href="/dashboard/notifications"
                aria-label={dict.dash.nav.notifications}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-navy-200 bg-white text-navy-800 hover:bg-navy-50"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unread > 0 && (
                  <span className="absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold-500 px-1 text-[9px] font-bold text-navy-950">
                    {unread}
                  </span>
                )}
              </Link>
            </div>
          </div>

          {userInfo?.isSandbox && (
            <div className="border-t border-gold-300 bg-gold-100/70 px-4 py-2.5 sm:px-6 lg:px-8" data-testid="sandbox-banner">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-navy-950">
                  <AlertTriangle className="h-3.5 w-3.5 text-gold-800" aria-hidden="true" />
                  {dict.common.sandboxBadge}
                </span>
                <span className="text-navy-800">{dict.dash.c.sandboxNote}</span>
              </div>
            </div>
          )}
        </header>

        <main id="main-content" className="px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
