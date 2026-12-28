'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Loader2, UserPlus } from 'lucide-react';
import { AuthShell, DevEmailNotice, AlertBanner } from './auth-shell';
import { useApp } from '@/components/app-provider';
import { COUNTRIES, LOCALES, getCountry } from '@/lib/countries';
import { apiFetch, errorMessage, fieldErrorMessage, ApiClientError } from '@/lib/client-api';

export default function RegisterForm() {
  const { dict, locale, country, setLocale } = useApp();
  const initialCountry = COUNTRIES.some((c) => c.code === country) ? country : 'US';
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    phoneCountry: initialCountry,
    country: initialCountry,
    addressLine1: '',
    addressLine2: '',
    city: '',
    region: '',
    postalCode: '',
    password: '',
    confirmPassword: '',
    acceptTerms: false,
    language: locale as string,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ devPath?: string; redirectTo?: string } | null>(null);

  const update = (key: keyof typeof form, value: string | boolean) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'country') next.phoneCountry = value as string;
      return next;
    });
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!form.acceptTerms) {
      setFields({ acceptTerms: dict.validation.required });
      return;
    }
    setBusy(true);
    setError('');
    setFields({});
    try {
      const res = await apiFetch<{ ok: boolean; redirectTo?: string; devPath?: string }>('/api/auth/register', {
        method: 'POST',
        body: {
          ...form,
          acceptTerms: form.acceptTerms === true,
          language: form.language || locale,
        },
      });
      setDone({ devPath: res.devPath, redirectTo: res.redirectTo });
    } catch (err) {
      setError(errorMessage(dict, err));
      if (err instanceof ApiClientError) {
        const mapped: Record<string, string> = {};
        for (const [k, v] of Object.entries(err.fieldErrors)) mapped[k] = fieldErrorMessage(dict, v);
        setFields(mapped);
      }
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <AuthShell>
        <div className="panel p-6 sm:p-8" data-testid="register-success">
          <h1 className="font-display text-3xl font-bold text-navy-950">{dict.auth.regTitle}</h1>
          <div className="mt-5">
            <AlertBanner kind="success">{dict.auth.registered}</AlertBanner>
          </div>
          {done.devPath ? (
            <DevEmailNotice devPath={done.devPath} />
          ) : (
            <p className="mt-5 text-xs leading-relaxed text-navy-600">{dict.pages.security.disclosure}</p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={done.redirectTo || '/login?registered=1'} className="btn-outline">
              {dict.auth.backLogin}
            </Link>
          </div>
        </div>
      </AuthShell>
    );
  }

  const phoneDial = getCountry(form.phoneCountry).dial;

  return (
    <AuthShell>
      <div className="panel p-6 sm:p-8" data-testid="register-card">
        <h1 className="font-display text-3xl font-bold text-navy-950">{dict.auth.regTitle}</h1>
        <p className="mt-2 text-sm font-semibold leading-relaxed text-navy-700">{dict.auth.regSub}</p>
        <p className="mt-3 rounded-xl bg-navy-50 px-4 py-3 text-xs leading-relaxed text-navy-700">{dict.brand.honestNote}</p>

        {error && (
          <div className="mt-5">
            <AlertBanner kind="error">{error}</AlertBanner>
          </div>
        )}

        <form onSubmit={onSubmit} className="mt-6 space-y-5" data-testid="register-form" noValidate>
          <div>
            <label htmlFor="reg-fullName" className="field-label block text-sm font-semibold text-navy-800">Full name</label>
            <input
              id="reg-fullName"
              name="fullName"
              autoComplete="name"
              value={form.fullName}
              onChange={(e) => update('fullName', e.target.value)}
              className="field-input mt-1 w-full"
              placeholder="Jane Doe"
            />
            {fields.fullName && <p className="mt-1 text-xs font-semibold text-red-600">{fields.fullName}</p>}
          </div>

          <div>
            <label htmlFor="reg-email" className="field-label block text-sm font-semibold text-navy-800">Email address</label>
            <input
              id="reg-email"
              name="email"
              type="email"
              autoComplete="email"
              dir="ltr"
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
              className="field-input mt-1 w-full"
              placeholder="you@example.com"
            />
            {fields.email && <p className="mt-1 text-xs font-semibold text-red-600">{fields.email}</p>}
          </div>

          <div>
            <label htmlFor="reg-country" className="field-label block text-sm font-semibold text-navy-800">Country</label>
            <select
              id="reg-country"
              name="country"
              value={form.country}
              onChange={(e) => update('country', e.target.value)}
              className="field-input mt-1 w-full"
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.name}
                </option>
              ))}
            </select>
            {fields.country && <p className="mt-1 text-xs font-semibold text-red-600">{fields.country}</p>}
          </div>

          <div>
            <label htmlFor="reg-phone" className="field-label block text-sm font-semibold text-navy-800">Phone number</label>
            <div className="mt-1 flex items-stretch overflow-hidden rounded-xl border border-navy-200 bg-white focus-within:border-navy-500">
              <span className="inline-flex items-center bg-navy-50 px-3 text-xs font-bold text-navy-700" dir="ltr">
                +{phoneDial}
              </span>
              <input
                id="reg-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                dir="ltr"
                value={form.phone}
                onChange={(e) => update('phone', e.target.value)}
                placeholder="2065550100"
                className="w-full bg-transparent px-3.5 py-2.5 text-sm text-navy-950 outline-none"
              />
            </div>
            {fields.phone && <p className="mt-1 text-xs font-semibold text-red-600">{fields.phone}</p>}
          </div>

          <div>
            <label htmlFor="reg-addressLine1" className="field-label block text-sm font-semibold text-navy-800">Address line 1</label>
            <input
              id="reg-addressLine1"
              name="addressLine1"
              autoComplete="address-line1"
              value={form.addressLine1}
              onChange={(e) => update('addressLine1', e.target.value)}
              className="field-input mt-1 w-full"
              placeholder="123 Main Street"
            />
            {fields.addressLine1 && <p className="mt-1 text-xs font-semibold text-red-600">{fields.addressLine1}</p>}
          </div>

          <div>
            <label htmlFor="reg-addressLine2" className="field-label block text-sm font-semibold text-navy-800">Address line 2 (optional)</label>
            <input
              id="reg-addressLine2"
              name="addressLine2"
              autoComplete="address-line2"
              value={form.addressLine2}
              onChange={(e) => update('addressLine2', e.target.value)}
              className="field-input mt-1 w-full"
              placeholder="Apt, suite, etc."
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="reg-city" className="field-label block text-sm font-semibold text-navy-800">City</label>
              <input
                id="reg-city"
                name="city"
                autoComplete="address-level2"
                value={form.city}
                onChange={(e) => update('city', e.target.value)}
                className="field-input mt-1 w-full"
              />
              {fields.city && <p className="mt-1 text-xs font-semibold text-red-600">{fields.city}</p>}
            </div>
            <div>
              <label htmlFor="reg-region" className="field-label block text-sm font-semibold text-navy-800">State / Region</label>
              <input
                id="reg-region"
                name="region"
                autoComplete="address-level1"
                value={form.region}
                onChange={(e) => update('region', e.target.value)}
                className="field-input mt-1 w-full"
              />
              {fields.region && <p className="mt-1 text-xs font-semibold text-red-600">{fields.region}</p>}
            </div>
            <div>
              <label htmlFor="reg-postalCode" className="field-label block text-sm font-semibold text-navy-800">Postal code</label>
              <input
                id="reg-postalCode"
                name="postalCode"
                autoComplete="postal-code"
                value={form.postalCode}
                onChange={(e) => update('postalCode', e.target.value)}
                className="field-input mt-1 w-full"
              />
              {fields.postalCode && <p className="mt-1 text-xs font-semibold text-red-600">{fields.postalCode}</p>}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-password" className="field-label block text-sm font-semibold text-navy-800">Password</label>
              <input
                id="reg-password"
                name="password"
                type="password"
                autoComplete="new-password"
                dir="ltr"
                value={form.password}
                onChange={(e) => update('password', e.target.value)}
                className="field-input mt-1 w-full"
              />
              {fields.password && <p className="mt-1 text-xs font-semibold text-red-600">{fields.password}</p>}
            </div>
            <div>
              <label htmlFor="reg-confirmPassword" className="field-label block text-sm font-semibold text-navy-800">Confirm password</label>
              <input
                id="reg-confirmPassword"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                dir="ltr"
                value={form.confirmPassword}
                onChange={(e) => update('confirmPassword', e.target.value)}
                className="field-input mt-1 w-full"
              />
              {fields.confirmPassword && <p className="mt-1 text-xs font-semibold text-red-600">{fields.confirmPassword}</p>}
            </div>
          </div>
          <p className="text-[11px] leading-relaxed text-navy-600">{dict.auth.pwHint || 'Use at least 12 characters, including uppercase, lowercase and a number.'}</p>

          <div>
            <label htmlFor="reg-language" className="field-label block text-sm font-semibold text-navy-800">Language</label>
            <select
              id="reg-language"
              name="language"
              value={form.language}
              onChange={(e) => {
                update('language', e.target.value);
                void setLocale(e.target.value as never);
              }}
              className="field-input mt-1 w-full"
            >
              {LOCALES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="flex items-start gap-3 rounded-xl border border-navy-100 bg-navy-50/40 p-4 text-xs font-semibold leading-relaxed text-navy-800">
              <input
                type="checkbox"
                name="acceptTerms"
                checked={form.acceptTerms}
                onChange={(e) => update('acceptTerms', e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-navy-300 text-navy-900"
              />
              <span>{dict.auth.acceptTerms || 'I agree to the terms and conditions'}</span>
            </label>
            {fields.acceptTerms && <p className="mt-1 text-xs font-semibold text-red-600">{fields.acceptTerms}</p>}
          </div>

          <button type="submit" disabled={busy} className="btn-gold w-full" data-testid="register-submit">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <UserPlus className="h-4 w-4" aria-hidden="true" />}
            {busy ? (dict.common.loading || 'Creating account…') : (dict.auth.regBtn || 'Create account')}
          </button>

          <p className="text-center text-xs text-navy-600">
            {dict.auth.haveAccount || 'Already have an account?'}{' '}
            <Link href="/login" className="font-bold text-navy-900 underline underline-offset-4">
              {dict.auth.loginLink || 'Log in'}
            </Link>
          </p>
        </form>
      </div>
    </AuthShell>
  );
}
