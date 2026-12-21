'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck } from 'lucide-react';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';

interface NotificationItem {
  id: string;
  category: string;
  title: string;
  body: string;
  titleKey?: string | null;
  bodyKey?: string | null;
  href?: string | null;
  readAt?: string | null;
  createdAt: string;
}

interface Prefs {
  notifyEmail: boolean;
  notifySecurity: boolean;
  notifyTransactions: boolean;
  notifyMarketing?: boolean;
}

export default function NotificationsPage() {
  const { dict, dateTime } = useApp();
  const router = useRouter();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [prefs, setPrefs] = useState<Prefs>({ notifyEmail: true, notifySecurity: true, notifyTransactions: true });
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const url = filter === 'unread' ? '/api/notifications?filter=unread' : '/api/notifications';
      const res = await apiFetch<{ notifications: NotificationItem[]; preferences: Prefs }>(url);
      setItems(res.notifications);
      if (res.preferences) setPrefs(res.preferences);
      setLoaded(true);
    } catch (err) {
      setError(errorMessage(dict, err));
    }
  }, [filter, dict]);

  useEffect(() => {
    void load();
  }, [load]);

  async function markAll() {
    setBusy(true);
    try {
      await apiFetch('/api/notifications', { method: 'PATCH', body: { action: 'markAllRead' } });
      await load();
      window.dispatchEvent(new Event('shb:shell-refresh'));
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  async function openItem(n: NotificationItem) {
    if (!n.readAt) {
      try {
        await apiFetch('/api/notifications', { method: 'PATCH', body: { action: 'markRead', id: n.id } });
        window.dispatchEvent(new Event('shb:shell-refresh'));
      } catch {
        // Non-blocking if preference write fails.
      }
    }
    if (n.href && n.href.startsWith('/')) router.push(n.href);
    else await load();
  }

  async function savePrefs() {
    setBusy(true);
    setMsg('');
    setError('');
    try {
      await apiFetch('/api/notifications', {
        method: 'PATCH',
        body: {
          action: 'preferences',
          notifyEmail: prefs.notifyEmail,
          notifySecurity: prefs.notifySecurity,
          notifyTransactions: prefs.notifyTransactions,
        },
      });
      setMsg(dict.dash.notif.saved);
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  const notifMap = dict.notif as unknown as Record<string, string>;

  return (
    <div className="space-y-6" data-testid="notifications-page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-bold text-navy-950">{dict.dash.notif.title}</h1>
        <button type="button" onClick={markAll} disabled={busy} className="btn-outline text-xs">
          <CheckCheck className="h-4 w-4" aria-hidden="true" />
          {dict.dash.notif.markAll}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setFilter('all')} className={filter === 'all' ? 'btn-primary' : 'btn-outline'}>
          {dict.dash.notif.all}
        </button>
        <button type="button" onClick={() => setFilter('unread')} className={filter === 'unread' ? 'btn-primary' : 'btn-outline'}>
          {dict.dash.notif.unread}
        </button>
      </div>

      {error && <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="panel overflow-hidden">
          {!loaded ? (
            <p className="p-10 text-center text-sm text-navy-600">{dict.common.loading}</p>
          ) : items.length === 0 ? (
            <p className="p-12 text-center text-sm text-navy-600">{dict.dash.notif.empty}</p>
          ) : (
            <ul className="divide-y divide-navy-50">
              {items.map((n) => {
                const title = n.titleKey && notifMap[n.titleKey] ? notifMap[n.titleKey] : n.title;
                const body = n.bodyKey && notifMap[n.bodyKey] ? notifMap[n.bodyKey] : n.body;
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => void openItem(n)}
                      className={`flex w-full items-start gap-4 px-6 py-5 text-start transition-colors hover:bg-navy-50/40 ${n.readAt ? '' : 'bg-gold-50/30'}`}
                    >
                      <div className={`mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${n.readAt ? 'bg-navy-50 text-navy-500' : 'bg-navy-900 text-gold-300'}`}>
                        <Bell className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-bold text-navy-950">{title}</p>
                          {!n.readAt && <span className="h-2 w-2 rounded-full bg-gold-500" aria-label={dict.dash.notif.unread} />}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-navy-600">{body}</p>
                        <p className="mt-2 text-[11px] text-navy-400">{dateTime(n.createdAt)}</p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <aside className="panel h-fit p-6">
          <h2 className="font-display text-lg font-bold text-navy-950">{dict.dash.notif.prefs}</h2>
          {msg && <p role="status" className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">{msg}</p>}
          <div className="mt-5 space-y-3 text-xs font-semibold text-navy-800">
            <label className="flex items-center justify-between gap-3 rounded-xl bg-navy-50/50 px-3.5 py-3">
              <span>{dict.dash.notif.pEmail}</span>
              <input type="checkbox" checked={prefs.notifyEmail} onChange={(e) => setPrefs((p) => ({ ...p, notifyEmail: e.target.checked }))} className="h-4 w-4" />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-xl bg-navy-50/50 px-3.5 py-3">
              <span>{dict.dash.notif.pSec}</span>
              <input type="checkbox" checked={prefs.notifySecurity} onChange={(e) => setPrefs((p) => ({ ...p, notifySecurity: e.target.checked }))} className="h-4 w-4" />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-xl bg-navy-50/50 px-3.5 py-3">
              <span>{dict.dash.notif.pTx}</span>
              <input type="checkbox" checked={prefs.notifyTransactions} onChange={(e) => setPrefs((p) => ({ ...p, notifyTransactions: e.target.checked }))} className="h-4 w-4" />
            </label>
          </div>
          <button type="button" onClick={savePrefs} disabled={busy} className="btn-primary mt-5 w-full">
            {busy ? dict.common.loading : dict.dash.notif.save}
          </button>
        </aside>
      </div>
    </div>
  );
}
