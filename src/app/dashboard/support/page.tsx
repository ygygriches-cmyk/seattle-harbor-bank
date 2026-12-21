'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { LifeBuoy, Send, MessageSquare, Lock, RotateCcw, ShieldCheck } from 'lucide-react';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';

interface TicketSummary {
  id: string;
  reference: string;
  category: string;
  subject: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}

interface TicketDetail {
  id: string;
  reference: string;
  subject: string;
  category: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  messages: Array<{ id: string; body: string; isMine: boolean; isStaff: boolean; createdAt: string }>;
}

interface AdminTicketSummary {
  id: string;
  reference: string;
  name: string;
  email: string;
  subject: string;
  category: string;
  isPublic: boolean;
  status: string;
  updatedAt: string;
}

type AdminTicketDetail = TicketDetail & { name: string; email: string };

export default function SupportPage() {
  const { dict, dateTime } = useApp();
  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<TicketDetail | null>(null);
  const [category, setCategory] = useState('GENERAL');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [role, setRole] = useState<string | null>(null);
  const [adminTickets, setAdminTickets] = useState<AdminTicketSummary[]>([]);
  const [adminDetail, setAdminDetail] = useState<AdminTicketDetail | null>(null);
  const [adminReply, setAdminReply] = useState('');
  const isStaffRole = role === 'ADMIN' || role === 'SUPPORT';

  const loadTickets = useCallback(async () => {
    try {
      const res = await apiFetch<{ tickets: TicketSummary[] }>('/api/support/tickets');
      setTickets(res.tickets);
    } catch (err) {
      setError(errorMessage(dict, err));
    }
  }, [dict]);

  const openTicket = useCallback(
    async (id: string) => {
      try {
        const res = await apiFetch<{ ticket: TicketDetail }>(`/api/support/tickets/${id}`);
        setDetail(res.ticket);
        setSelectedId(id);
      } catch (err) {
        setError(errorMessage(dict, err));
      }
    },
    [dict],
  );

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  useEffect(() => {
    apiFetch<{ authenticated: boolean; user?: { role?: string } }>('/api/auth/session')
      .then((r) => {
        if (r.authenticated && r.user?.role) setRole(r.user.role);
      })
      .catch(() => {});
  }, []);

  const loadAdminTickets = useCallback(async () => {
    try {
      const res = await apiFetch<{ tickets: AdminTicketSummary[] }>('/api/admin/support/inbox');
      setAdminTickets(res.tickets);
    } catch {
      // Staff-only endpoint: non-staff sessions simply skip the inbox.
    }
  }, []);

  useEffect(() => {
    if (role === 'ADMIN' || role === 'SUPPORT') void loadAdminTickets();
  }, [role, loadAdminTickets]);

  const openAdminTicket = useCallback(
    async (id: string) => {
      try {
        const res = await apiFetch<{ ticket: AdminTicketDetail }>(`/api/admin/support/${id}?ticketId=${id}`);
        setAdminDetail(res.ticket);
      } catch (err) {
        setError(errorMessage(dict, err));
      }
    },
    [dict],
  );

  async function sendAdminReply(e: FormEvent) {
    e.preventDefault();
    if (!adminDetail || busy || !adminReply.trim()) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/api/admin/support/${adminDetail.id}`, {
        method: 'PATCH',
        body: { ticketId: adminDetail.id, reply: adminReply.trim() },
      });
      setAdminReply('');
      await openAdminTicket(adminDetail.id);
      await loadAdminTickets();
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  async function createTicket(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const res = await apiFetch<{ ok: boolean; ticketId: string; reference: string }>('/api/support/tickets', {
        method: 'POST',
        body: { category, subject, message },
      });
      setSubject('');
      setMessage('');
      setMsg(`${dict.dash.sup.created} · ${res.reference}`);
      await loadTickets();
      await openTicket(res.ticketId);
      window.dispatchEvent(new Event('shb:shell-refresh'));
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  async function sendReply(e: FormEvent) {
    e.preventDefault();
    if (!detail || busy || !reply.trim()) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/api/support/tickets/${detail.id}`, { method: 'POST', body: { message: reply.trim() } });
      setReply('');
      await openTicket(detail.id);
      await loadTickets();
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  async function toggleClose() {
    if (!detail) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/api/support/tickets/${detail.id}`, {
        method: 'PATCH',
        body: { action: detail.status === 'CLOSED' ? 'reopen' : 'close' },
      });
      await openTicket(detail.id);
      await loadTickets();
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  const catLabel = (c: string) => {
    if (c === 'REPORT') return dict.chat.report;
    if (c === 'PAYMENTS') return dict.pages.form.catPayments;
    if (c === 'CARDS') return dict.pages.form.catCards;
    if (c === 'SECURITY') return dict.pages.form.catSecurity;
    return dict.pages.form.catGeneral;
  };

  return (
    <div className="space-y-6" data-testid="dashboard-support-page">
      <div>
        <h1 className="font-display text-3xl font-bold text-navy-950">{dict.dash.sup.title}</h1>
        <p className="mt-1 text-sm text-navy-600">{dict.dash.sup.sub}</p>
      </div>

      {error && <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div>}
      {msg && <div role="status" data-testid="support-created-msg" className="rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">{msg}</div>}

      <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <div className="space-y-5">
          <form onSubmit={createTicket} className="panel p-6" data-testid="dashboard-ticket-form">
            <div className="flex items-center gap-2">
              <LifeBuoy className="h-5 w-5 text-gold-600" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-navy-950">{dict.dash.sup.newT}</h2>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="sup-cat" className="field-label">{dict.dash.sup.category}</label>
                <select id="sup-cat" value={category} onChange={(e) => setCategory(e.target.value)} className="field-input">
                  <option value="GENERAL">{dict.pages.form.catGeneral}</option>
                  <option value="PAYMENTS">{dict.pages.form.catPayments}</option>
                  <option value="CARDS">{dict.pages.form.catCards}</option>
                  <option value="SECURITY">{dict.pages.form.catSecurity}</option>
                </select>
              </div>
              <div>
                <label htmlFor="sup-subject" className="field-label">{dict.dash.sup.subject}</label>
                <input id="sup-subject" required minLength={4} value={subject} onChange={(e) => setSubject(e.target.value)} className="field-input" />
              </div>
              <div>
                <label htmlFor="sup-msg" className="field-label">{dict.dash.sup.msg}</label>
                <textarea id="sup-msg" rows={4} required minLength={10} value={message} onChange={(e) => setMessage(e.target.value)} className="field-input" />
              </div>
              <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? dict.common.loading : dict.dash.sup.send}</button>
            </div>
          </form>

          <div className="panel overflow-hidden">
            <div className="border-b border-navy-100 px-5 py-3.5 text-sm font-bold text-navy-900">{dict.dash.sup.yours}</div>
            {tickets.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-navy-500">{dict.dash.sup.empty}</p>
            ) : (
              <ul className="divide-y divide-navy-50">
                {tickets.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => openTicket(t.id)}
                      className={`w-full px-5 py-4 text-start hover:bg-navy-50/50 ${selectedId === t.id ? 'bg-navy-50' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-bold text-navy-600" dir="ltr">{t.reference}</span>
                        <span className={`badge ${t.status === 'CLOSED' ? 'bg-navy-100 text-navy-600' : 'bg-emerald-100 text-emerald-700'}`}>
                          {t.status === 'CLOSED' ? dict.common.close : dict.common.active}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs font-bold text-navy-950">{t.subject}</p>
                      <p className="mt-1 text-[11px] text-navy-500">{catLabel(t.category)}</p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="panel min-h-[320px] p-6">
          {!detail ? (
            <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center text-navy-500">
              <MessageSquare className="h-10 w-10 text-navy-300" aria-hidden="true" />
              <p className="mt-3 text-xs font-semibold">{dict.dash.sup.empty}</p>
            </div>
          ) : (
            <div className="space-y-5" data-testid="ticket-detail">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-100 pb-4">
                <div>
                  <p className="font-mono text-xs font-bold text-navy-500" dir="ltr">{detail.reference}</p>
                  <h2 className="mt-1 font-display text-xl font-bold text-navy-950">{detail.subject}</h2>
                </div>
                <button type="button" onClick={toggleClose} disabled={busy} className="btn-outline text-xs">
                  {detail.status === 'CLOSED' ? <RotateCcw className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                  {detail.status === 'CLOSED' ? dict.dash.sup.reopen : dict.dash.sup.close}
                </button>
              </div>

              <div className="space-y-3">
                {detail.messages.map((m) => (
                  <div key={m.id} className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${m.isMine ? 'ms-auto bg-navy-900 text-white' : 'me-auto bg-navy-50 text-navy-900'}`}>
                    <p>{m.body}</p>
                    <p className={`mt-2 text-[10px] ${m.isMine ? 'text-white/60' : 'text-navy-500'}`}>
                      {m.isStaff ? `${dict.dash.sup.team} · ` : ''}
                      {dateTime(m.createdAt)}
                    </p>
                  </div>
                ))}
              </div>

              {detail.status !== 'CLOSED' && (
                <form onSubmit={sendReply} className="flex flex-col gap-2 border-t border-navy-100 pt-4 sm:flex-row">
                  <input
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder={dict.dash.sup.reply}
                    aria-label={dict.dash.sup.reply}
                    className="field-input flex-1"
                  />
                  <button type="submit" disabled={busy || !reply.trim()} className="btn-primary text-xs">
                    <Send className="h-3.5 w-3.5" />
                    {dict.dash.sup.replyBtn}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      {isStaffRole && (
        <div className="panel overflow-hidden" data-testid="admin-inbox">
          <div className="border-b border-navy-100 px-5 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-gold-600" aria-hidden="true" />
                <span className="text-sm font-bold text-navy-900">{dict.dash.sup.team}</span>
                <span className="badge bg-navy-900 text-gold-300">ADMIN</span>
              </div>
              <button type="button" onClick={() => void loadAdminTickets()} className="btn-outline !px-3 !py-1.5 text-xs">
                {dict.common.retry}
              </button>
            </div>
          </div>
          {adminTickets.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-navy-500">{dict.dash.sup.empty}</p>
          ) : (
            <ul className="divide-y divide-navy-50">
              {adminTickets.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => void openAdminTicket(t.id)}
                    className={`w-full px-5 py-4 text-start hover:bg-navy-50/50 ${adminDetail?.id === t.id ? 'bg-navy-50' : ''}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono font-bold text-navy-600" dir="ltr">{t.reference}</span>
                      <span className={`badge ${t.category === 'REPORT' ? 'bg-red-100 text-red-700' : 'bg-navy-50 text-navy-700'}`}>{catLabel(t.category)}</span>
                      <span className={`badge ${t.status === 'CLOSED' ? 'bg-navy-100 text-navy-600' : 'bg-emerald-100 text-emerald-700'}`}>
                        {t.status === 'CLOSED' ? dict.common.close : dict.common.active}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-bold text-navy-950">{t.subject}</p>
                    <p className="mt-1 text-[11px] text-navy-500">{t.name} · <span dir="ltr">{t.email}</span></p>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {adminDetail && (
            <div className="border-t border-navy-100 px-5 py-5" data-testid="admin-ticket-detail">
              <div className="border-b border-navy-100 pb-4">
                <p className="font-mono text-xs font-bold text-navy-500" dir="ltr">{adminDetail.reference}</p>
                <h3 className="mt-1 font-display text-lg font-bold text-navy-950">{adminDetail.subject}</h3>
                <p className="mt-1 text-xs text-navy-500">{adminDetail.name} · <span dir="ltr">{adminDetail.email}</span></p>
              </div>
              <div className="mt-4 space-y-3">
                {adminDetail.messages.map((m) => (
                  <div key={m.id} className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${m.isMine ? 'ms-auto bg-navy-900 text-white' : 'me-auto bg-navy-50 text-navy-900'}`}>
                    <p>{m.body}</p>
                    <p className={`mt-2 text-[10px] ${m.isMine ? 'text-white/60' : 'text-navy-500'}`}>
                      {m.isStaff ? `${dict.dash.sup.team} · ` : ''}
                      {dateTime(m.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
              {adminDetail.status !== 'CLOSED' && (
                <form onSubmit={sendAdminReply} className="mt-4 flex flex-col gap-2 border-t border-navy-100 pt-4 sm:flex-row" data-testid="admin-reply-form">
                  <input
                    value={adminReply}
                    onChange={(e) => setAdminReply(e.target.value)}
                    placeholder={dict.dash.sup.reply}
                    aria-label={dict.dash.sup.reply}
                    className="field-input flex-1"
                  />
                  <button type="submit" disabled={busy || !adminReply.trim()} className="btn-primary text-xs">
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    {dict.dash.sup.replyBtn}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
