'use client';
import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  ChevronLeft,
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
  Grid2X2,
  Home,
  Wallet,
  MessageCircle,
  Headphones,
  ArrowRight,
} from 'lucide-react';
import { BrandLogo } from '@/components/logo';
import { LanguageCountryPickers } from '@/components/language-country';
import { useApp } from '@/components/app-provider';
import { apiFetch } from '@/lib/client-api';

interface ShellUser {
  id?: string;
  fullName?: string;
  isSandbox?: boolean;
  avatarAssetId?: string | null;
  avatarUrl?: string | null;
  timezone?: string;
}

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
};

export function DashboardShell({
  children,
}: {
  children: ReactNode;
}) {
  const { dict } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [userInfo, setUserInfo] = useState<ShellUser | null>(null);
  const [unread, setUnread] = useState(0);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const avatarSrc = userInfo?.avatarUrl
    ? userInfo.avatarUrl
    : userInfo?.avatarAssetId
      ? `/api/profile/avatar/${encodeURIComponent(userInfo.avatarAssetId)}`
      : null;

  const initials = (userInfo?.fullName || 'User')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  const loadShellInfo = useCallback(async () => {
    try {
      const sess = await apiFetch<{ authenticated: boolean; user?: ShellUser }>('/api/auth/session');
      if (!sess.authenticated) {
        window.location.assign('/login');
        return;
      }
      setUserInfo(sess.user || null);
      setAvatarFailed(false);
      const notif = await apiFetch<{ unreadCount: number }>('/api/notifications');
      setUnread(notif.unreadCount || 0);
    } catch {
      // Page-level calls handle expired sessions.
    }
  }, []);

  useEffect(() => {
    void loadShellInfo();
  }, [loadShellInfo, pathname]);

  useEffect(() => {
    const handler = () => {
      void loadShellInfo();
    };
    window.addEventListener('shb:shell-refresh', handler);
    return () => {
      window.removeEventListener('shb:shell-refresh', handler);
    };
  }, [loadShellInfo]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen]);

  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push('/dashboard');
  }

  async function logout() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST', body: {} });
    } catch {
      // Continue if the session has already expired.
    }
    window.location.assign('/');
  }

  const groups: Array<{ title: string; items: NavItem[] }> = [
    {
      title: 'Overview',
      items: [
        { href: '/dashboard', label: dict.dash.nav.overview, icon: LayoutDashboard, exact: true },
        { href: '/dashboard/accounts', label: dict.dash.nav.accounts, icon: Landmark },
        { href: '/dashboard/transactions', label: dict.dash.nav.transactions, icon: ListOrdered },
      ],
    },
    {
      title: 'Move money',
      items: [
        { href: '/dashboard/transfers', label: dict.dash.nav.transfers, icon: ArrowLeftRight },
        { href: '/dashboard/payments', label: dict.dash.nav.payments, icon: Send },
        { href: '/dashboard/beneficiaries', label: dict.dash.nav.beneficiaries, icon: Users },
      ],
    },
    {
      title: 'Products',
      items: [
        { href: '/dashboard/cards', label: dict.dash.nav.cards, icon: CreditCard },
        { href: '/dashboard/savings', label: dict.dash.nav.savings, icon: PiggyBank },
        { href: '/dashboard/loans', label: dict.dash.nav.loan, icon: Banknote },
        { href: '/dashboard/statements', label: dict.dash.nav.statements, icon: FileText },
      ],
    },
    {
      title: 'Account',
      items: [
        { href: '/dashboard/notifications', label: dict.dash.nav.notifications, icon: Bell },
        { href: '/dashboard/profile', label: dict.dash.nav.profile, icon: UserCircle },
        { href: '/dashboard/security', label: dict.dash.nav.security, icon: ShieldCheck },
        { href: '/dashboard/support', label: dict.dash.nav.support, icon: LifeBuoy },
      ],
    },
  ];

  const navContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="border-b border-navy-100 px-5 py-5">
        <BrandLogo />
        {userInfo?.fullName && (
          <p className="mt-3 truncate text-xs font-semibold text-navy-500">{userInfo.fullName}</p>
        )}
      </div>
      <nav aria-label={dict.dash.nav.overview} className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {groups.map((group) => (
          <div key={group.title}>
            <p className="mb-1.5 px-3.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-navy-400">
              {group.title}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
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
                      <span
                        className={`ms-auto rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          active ? 'bg-gold-400 text-navy-950' : 'bg-gold-100 text-gold-800'
                        }`}
                      >
                        {unread}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-navy-100 p-3">
        <button type="button" onClick={logout} className="nav-link w-full text-start" data-testid="dashboard-logout">
          <LogOut className="h-4 w-4 shrink-0" />
          <span>{dict.dash.nav.logout}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-navy-950">
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 border-e border-navy-100 bg-white lg:block">
        {navContent()}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-navy-950/55 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-label={dict.common.close}
          />
          <div
            id="dashboard-mobile-nav"
            data-testid="dashboard-mobile-nav"
            role="dialog"
            aria-modal="true"
            aria-label={dict.nav.openMenu}
            className="absolute inset-y-0 start-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-navy-100 px-4 py-3">
              <span className="text-sm font-bold text-navy-900">Menu</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={dict.common.close}
                className="rounded-lg p-2 text-navy-700 hover:bg-navy-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{navContent(() => setMobileOpen(false))}</div>
          </div>
        </div>
      )}

      <div className="lg:ps-64">
        <header className="sticky top-0 z-20 border-b border-navy-100/80 bg-white/90 backdrop-blur-md">
          <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex shrink-0 items-center gap-2">
              {pathname !== '/dashboard' && (
                <button
                  type="button"
                  onClick={goBack}
                  aria-label="Go back"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-navy-200 bg-white text-navy-900 transition hover:bg-navy-50 active:scale-95"
                >
                  <ChevronLeft className="h-6 w-6" strokeWidth={2.5} />
                </button>
              )}
              <button
                type="button"
                data-testid="dashboard-menu-btn"
                aria-expanded={mobileOpen}
                aria-controls="dashboard-mobile-nav"
                aria-label={dict.nav.openMenu}
                onClick={() => setMobileOpen(true)}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-navy-200 bg-white text-navy-900 hover:bg-navy-50 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="hidden min-w-0 lg:block">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-navy-400">Seattle Harbor Bank</p>
                <p className="truncate text-sm font-semibold text-navy-900">Online Banking</p>
              </div>
            </div>

            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <LanguageCountryPickers compact />
              <Link
                href="/dashboard/notifications"
                aria-label={dict.dash.nav.notifications}
                className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-navy-200 bg-white text-navy-800 hover:bg-navy-50"
              >
                <Bell className="h-5 w-5" />
                {unread > 0 && (
                  <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold-500 px-1 text-[10px] font-bold text-navy-950">
                    {unread}
                  </span>
                )}
              </Link>
              <Link
                href="/dashboard/profile"
                aria-label="View profile"
                title={userInfo?.fullName || 'Profile'}
                className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-navy-200 bg-navy-50 text-navy-700 transition hover:border-gold-500 hover:bg-navy-100"
              >
                {avatarSrc && !avatarFailed ? (
                  <img
                    key={avatarSrc}
                    src={avatarSrc}
                    alt="Profile"
                    className="h-full w-full object-cover"
                    onError={() => setAvatarFailed(true)}
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-sm font-bold">
                    {initials || <UserCircle className="h-6 w-6" />}
                  </span>
                )}
              </Link>
            </div>
          </div>
        </header>

        <main id="main-content" className="px-4 pb-28 pt-6 sm:px-6 sm:pb-32 sm:pt-8 lg:px-8 lg:pb-10">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>

      <nav
        aria-label="Main navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#071b3d] text-white shadow-[0_-8px_28px_rgba(7,27,61,0.18)] lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="relative mx-auto grid h-[76px] max-w-2xl grid-cols-5 items-center px-2">
          <Link
            href="/dashboard"
            aria-current={pathname === '/dashboard' ? 'page' : undefined}
            className={`relative flex h-full flex-col items-center justify-center gap-1 ${
              pathname === '/dashboard' ? 'text-[#e7b84f]' : 'text-white'
            }`}
          >
            <Home className="h-7 w-7" strokeWidth={2.5} />
            <span className="text-[11px] font-semibold">Home</span>
            {pathname === '/dashboard' && (
              <span className="absolute bottom-1 h-1 w-4/5 rounded-full bg-[#e7b84f]" />
            )}
          </Link>
          <Link
            href="/dashboard/accounts"
            aria-current={pathname.startsWith('/dashboard/accounts') ? 'page' : undefined}
            className={`flex h-full flex-col items-center justify-center gap-1 ${
              pathname.startsWith('/dashboard/accounts') ? 'text-[#e7b84f]' : 'text-white'
            }`}
          >
            <Wallet className="h-7 w-7" strokeWidth={2.5} />
            <span className="text-[11px] font-semibold">Accounts</span>
          </Link>
          <div className="relative flex h-full items-center justify-center">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open dashboard menu"
              aria-expanded={mobileOpen}
              className="relative -mt-7 flex h-[68px] w-[68px] items-center justify-center rounded-full border-[5px] border-[#071b3d] bg-[#e7b84f] text-[#071b3d] shadow-lg transition-transform active:scale-95"
            >
              <Grid2X2 className="h-8 w-8" strokeWidth={3} />
            </button>
          </div>
          <Link
            href="/dashboard/cards"
            aria-current={pathname.startsWith('/dashboard/cards') ? 'page' : undefined}
            className={`flex h-full flex-col items-center justify-center gap-1 ${
              pathname.startsWith('/dashboard/cards') ? 'text-[#e7b84f]' : 'text-white'
            }`}
          >
            <CreditCard className="h-7 w-7" strokeWidth={2.5} />
            <span className="text-[11px] font-semibold">Cards</span>
          </Link>
          <Link
            href="/dashboard/profile"
            aria-current={pathname.startsWith('/dashboard/profile') ? 'page' : undefined}
            className={`flex h-full flex-col items-center justify-center gap-1 ${
              pathname.startsWith('/dashboard/profile') ? 'text-[#e7b84f]' : 'text-white'
            }`}
          >
            <UserCircle className="h-7 w-7" strokeWidth={2.5} />
            <span className="text-[11px] font-semibold">Profile</span>
          </Link>
        </div>
      </nav>

      <button
        type="button"
        onClick={() => setSupportOpen(true)}
        aria-label="Open support"
        className="fixed bottom-24 end-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#e7b84f] text-[#071b3d] shadow-lg transition hover:bg-[#f0ca70] active:scale-95 lg:bottom-8"
        data-testid="support-float-btn"
      >
        <MessageCircle className="h-7 w-7" strokeWidth={2.4} />
      </button>

      {supportOpen && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center">
          <button
            type="button"
            className="absolute inset-0 bg-navy-950/50 backdrop-blur-sm"
            aria-label="Close support"
            onClick={() => setSupportOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Support"
            className="relative z-10 flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="bg-[#0a2242] px-5 pb-6 pt-5 text-white">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#e7b84f] text-xs font-black text-[#071b3d]">
                    SH
                  </span>
                  <span className="text-xs font-bold uppercase tracking-wider text-white/80">
                    Seattle Harbor Bank
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSupportOpen(false)}
                  className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <h2 className="font-display text-2xl font-bold tracking-tight">
                Hi{userInfo?.fullName ? `, ${userInfo.fullName.split(' ')[0]}` : ''}
              </h2>
              <p className="mt-1 text-sm text-white/75">How can we help today?</p>
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Online · Replies in mins
              </p>
            </div>

            <div className="space-y-3 overflow-y-auto p-4">
              <div className="rounded-2xl border border-navy-100 bg-white p-4 shadow-sm">
                <p className="text-sm font-bold text-navy-950">Quick actions</p>
                <div className="mt-3 grid grid-cols-4 gap-2">
                  {[
                    { href: '/dashboard/transfers', label: 'Transfer', icon: ArrowLeftRight },
                    { href: '/dashboard/payments', label: 'Pay bills', icon: Send },
                    { href: '/dashboard/cards', label: 'Cards', icon: CreditCard },
                    { href: '/dashboard/accounts', label: 'Accounts', icon: Wallet },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.label}
                        href={item.href}
                        onClick={() => setSupportOpen(false)}
                        className="flex flex-col items-center gap-1.5 rounded-xl bg-navy-50/80 px-1 py-3 text-center transition hover:bg-navy-100"
                      >
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#173c70] shadow-sm">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="text-[10px] font-semibold text-navy-800">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>

              <Link
                href="/dashboard/support"
                onClick={() => setSupportOpen(false)}
                className="flex items-center gap-3 rounded-2xl border border-navy-100 bg-white p-4 shadow-sm transition hover:border-navy-200 hover:shadow-md"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <Headphones className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-navy-950">Talk to support</p>
                  <p className="text-xs text-navy-500">Real humans, real fast</p>
                </div>
                <ArrowRight className="h-4 w-4 text-navy-400" />
              </Link>

              <Link
                href="/dashboard/security"
                onClick={() => setSupportOpen(false)}
                className="flex items-center gap-3 rounded-2xl border border-navy-100 bg-white p-4 shadow-sm transition hover:border-navy-200"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-50 text-navy-700">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-navy-950">Security center</p>
                  <p className="text-xs text-navy-500">Password, 2FA & devices</p>
                </div>
                <ArrowRight className="h-4 w-4 text-navy-400" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
