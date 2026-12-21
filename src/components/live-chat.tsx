'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2, MessageCircle, Send, X } from 'lucide-react';
import { useApp } from './app-provider';
import { apiFetch, errorMessage, fieldErrorMessage, ApiClientError } from '@/lib/client-api';

/**
 * Public live-chat widget. Submitting creates a support ticket on the backend
 * (Dashboard → Support for staff). Choosing "Report a problem" escalates the
 * ticket: the configured ADMIN_ALERT_EMAIL inbox receives an alert email, and
 * staff replies from the dashboard are emailed back to the customer.
 */
export function LiveChat() {
  const { dict } = useApp();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [reference, setReference] = useState<string | null>(null);
  const [escalated, setEscalated] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', category: 'GENERAL', message: '', website: '' });
  const set = (k: keyof typeof form, v: string) => setForm((prev) => ({ ...prev, [k]: v }));

  // Prefill identity for signed-in customers.
  useEffect(() => {
    let active = true;
    apiFetch<{ authenticated: boolean; user?: { fullName?: string; email?: string } }>('/api/auth/session')
      .then((res) => {
        if (active && res.authenticated && res.user) {
          setForm((prev) => ({
            ...prev,
            name: prev.name || res.user?.fullName || '',
            email: prev.email || res.user?.email || '',
          }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const categories = [
    { value: 'GENERAL', label: dict.pages.form.catGeneral },
    { value: 'PAYMENTS', label: dict.pages.form.catPayments },
    { value: 'CARDS', label: dict.pages.form.catCards },
    { value: 'SECURITY', label: dict.pages.form.catSecurity },
    { value: 'REPORT', label: dict.chat.report },
  ];

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setFields({});
    const topic = categories.find((c) => c.value === form.category);
    try {
      const res = await apiFetch<{ ok: boolean; reference?: string }>('/api/support/public', {
        method: 'POST',
        body: {
          name: form.name,
          email: form.email,
          subject: topic ? topic.label : dict.pages.form.catGeneral,
          category: form.category,
          message: form.message,
          website: form.website,
        },
      });
      setReference(res.reference || 'RECEIVED');
      setEscalated(form.category === 'REPORT');
    } catch (err) {
      setError(errorMessage(dict, err));
      if (err instanceof ApiClientError && Object.keys(err.fieldErrors).length) {
        const mapped: Record<string, string> = {};
        for (const [k, v] of Object.entries(err.fieldErrors)) mapped[k] = fieldErrorMessage(dict, v);
        setFields(mapped);
      }
    } finally {
      setBusy(false);
    }
  }

  function resetChat() {
    setReference(null);
    setEscalated(false);
    setForm((prev) => ({ ...prev, message: '', website: '' }));
  }

  return (
    <>
      <button
        type="button"
        data-testid="live-chat-btn"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={dict.nav.support}
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-5 end-5 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full text-navy-950 shadow-soft transition-transform duration-300 hover:-translate-y-1"
        style={{ background: 'linear-gradient(135deg, #f3e2ab 0%, #dcb965 45%, #b88b2f 100%)' }}
      >
        {open ? <X className="h-6 w-6" aria-hidden="true" /> : <MessageCircle className="h-6 w-6" aria-hidden="true" />}
      </button>

      {open && (
        <div
          data-testid="live-chat-panel"
          role="dialog"
          aria-label={dict.nav.support}
          className="panel fixed bottom-24 end-5 z-50 flex max-h-[min(72dvh,560px)] w-[min(92vw,380px)] flex-col overflow-hidden shadow-soft"
        >
          <div className="harbor-hero-bg flex items-center justify-between gap-3 px-5 py-4">
            <div className="min-w-0">
              <p className="font-display text-lg font-bold text-white">{dict.nav.support}</p>
              <p className="mt-0.5 truncate text-[11px] text-white/70">{dict.home.contact.note}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={dict.common.close}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="overflow-y-auto p-5">
            {reference ? (
              <div className="space-y-3 text-center" data-testid="live-chat-success">
                <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600" aria-hidden="true" />
                <p className="font-display text-lg font-bold text-navy-950">{dict.pages.form.sent}</p>
                <p data-testid="live-chat-reference" className="rounded-xl bg-navy-50 px-4 py-3 font-mono text-base font-bold tracking-wide text-navy-900" dir="ltr">
                  {reference}
                </p>
                {escalated && <p className="text-xs font-semibold leading-relaxed text-red-700">{dict.chat.escalated}</p>}
                <p className="text-xs leading-relaxed text-navy-600">{dict.home.contact.note}</p>
                <button type="button" onClick={resetChat} className="btn-outline w-full text-xs">
                  {dict.common.back}
                </button>
              </div>
            ) : (
              <form onSubmit={onSubmit} data-testid="live-chat-form" className="space-y-3.5">
                {error && (
                  <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                    {error}
                  </div>
                )}

                <div>
                  <label htmlFor="chat-name" className="field-label">{dict.pages.form.name}</label>
                  <input
                    id="chat-name"
                    name="name"
                    required
                    minLength={2}
                    value={form.name}
                    onChange={(e) => set('name', e.target.value)}
                    className="field-input"
                    autoComplete="name"
                  />
                  {fields.name && <p className="mt-1 text-xs font-semibold text-red-600">{fields.name}</p>}
                </div>

                <div>
                  <label htmlFor="chat-email" className="field-label">{dict.common.email}</label>
                  <input
                    id="chat-email"
                    name="email"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => set('email', e.target.value)}
                    className="field-input"
                    autoComplete="email"
                    dir="ltr"
                  />
                  {fields.email && <p className="mt-1 text-xs font-semibold text-red-600">{fields.email}</p>}
                </div>

                <div>
                  <label htmlFor="chat-topic" className="field-label">{dict.pages.form.category}</label>
                  <select
                    id="chat-topic"
                    name="category"
                    value={form.category}
                    onChange={(e) => set('category', e.target.value)}
                    className="field-input"
                  >
                    {categories.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="chat-message" className="field-label">{dict.pages.form.message}</label>
                  <textarea
                    id="chat-message"
                    name="message"
                    rows={4}
                    required
                    minLength={10}
                    value={form.message}
                    onChange={(e) => set('message', e.target.value)}
                    className="field-input resize-y"
                  />
                  {fields.message && <p className="mt-1 text-xs font-semibold text-red-600">{fields.message}</p>}
                </div>

                {/* Honeypot */}
                <input
                  type="text"
                  name="website"
                  value={form.website}
                  onChange={(e) => set('website', e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="pointer-events-none fixed -left-[9999px] opacity-0"
                />

                <button type="submit" disabled={busy} data-testid="chat-send" className="btn-primary w-full">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />}
                  <span>{busy ? dict.pages.form.sending : dict.pages.form.send}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
