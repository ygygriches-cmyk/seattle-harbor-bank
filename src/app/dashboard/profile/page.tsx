'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  UserCircle,
  Upload,
  Trash2,
  CheckCircle2,
  ShieldCheck,
  Mail,
  MapPin,
  Phone,
} from 'lucide-react';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage, ApiClientError } from '@/lib/client-api';
import { COUNTRIES } from '@/lib/countries';
import { LiveDateTime } from '@/components/live-datetime';

interface ProfileData {
  id: string;
  fullName: string;
  nickname?: string | null;
  pendingEmail?: string | null;
  email: string;
  emailVerifiedAt?: string | null;
  phone: string;
  phoneCountry?: string | null;
  country: string;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  region?: string | null;
  postalCode?: string | null;
  language: string;
  timezone: string;
  avatarAssetId?: string | null;
  identityVerified: boolean;
  isSandbox: boolean;
  twoFactorEnabled: boolean;
}

export default function ProfilePage() {
  const { dict, countryName } = useApp();

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [form, setForm] = useState({
    fullName: '',
    nickname: '',
    phone: '',
    country: 'US',
    addressLine1: '',
    addressLine2: '',
    city: '',
    region: '',
    postalCode: '',
  });
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [emailForm, setEmailForm] = useState({ email: '', currentPassword: '' });
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailFieldErr, setEmailFieldErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});
  const [avatarVersion, setAvatarVersion] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function load() {
    try {
      const res = await apiFetch<{ profile: ProfileData }>('/api/profile');
      const p = res.profile;
      setProfile(p);
      setForm({
        fullName: p.fullName || '',
        nickname: p.nickname || '',
        phone: p.phone || '',
        country: p.country || 'US',
        addressLine1: p.addressLine1 || '',
        addressLine2: p.addressLine2 || '',
        city: p.city || '',
        region: p.region || '',
        postalCode: p.postalCode || '',
      });
    } catch (err) {
      setError(errorMessage(dict, err));
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function onPickPhoto(next: File | null) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(next);
    setPreviewUrl(next ? URL.createObjectURL(next) : null);
  }

  async function saveEmailChange(e: FormEvent) {
    e.preventDefault();
    if (emailBusy) return;
    setEmailBusy(true);
    setMsg('');
    setError('');
    setEmailFieldErr('');
    try {
      await apiFetch('/api/profile', {
        method: 'PATCH',
        body: {
          email: emailForm.email.trim().toLowerCase(),
          currentPassword: emailForm.currentPassword,
        },
      });
      setEmailForm({ email: '', currentPassword: '' });
      setMsg(dict.dash.prof.emailPending);
      await load();
    } catch (err) {
      setError(errorMessage(dict, err));
      if (err instanceof ApiClientError && err.fieldErrors.email) {
        setEmailFieldErr(dict.validation.email);
      }
    } finally {
      setEmailBusy(false);
    }
  }

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMsg('');
    setError('');
    setFieldErr({});
    try {
      await apiFetch('/api/profile', {
        method: 'PATCH',
        body: { ...form, phoneCountry: form.country },
      });
      setMsg(dict.dash.prof.saved);
      await load();
      window.dispatchEvent(new Event('shb:shell-refresh'));
    } catch (err) {
      setError(errorMessage(dict, err));
      if (err instanceof ApiClientError) {
        const map: Record<string, string> = {};
        for (const [k, v] of Object.entries(err.fieldErrors)) {
          const shortKey = v.startsWith('validation')
            ? v.slice(10).charAt(0).toLowerCase() + v.slice(11)
            : v;
          map[k] =
            (dict.validation as Record<string, string>)[shortKey] ||
            dict.common.errorGeneric;
        }
        setFieldErr(map);
      }
    } finally {
      setBusy(false);
    }
  }

  async function uploadAvatar() {
    if (!file) return;
    setError('');
    setMsg('');
    if (file.size > 4 * 1024 * 1024) {
      setError(dict.errors.IMAGE_TOO_LARGE);
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError(dict.errors.IMAGE_TYPE_UNSUPPORTED);
      return;
    }
    setAvatarBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await apiFetch('/api/profile/avatar', { method: 'POST', formData: fd });
      setFile(null);
      setPreviewUrl(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setMsg(dict.dash.prof.photoOk);
      await load();
      setAvatarVersion((v) => v + 1);
      window.dispatchEvent(new Event('shb:shell-refresh'));
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setAvatarBusy(false);
    }
  }

  async function removeAvatar() {
    setAvatarBusy(true);
    setError('');
    setMsg('');
    try {
      await apiFetch('/api/profile/avatar', { method: 'DELETE' });
      setMsg(dict.dash.prof.photoDel);
      setPreviewUrl(null);
      await load();
      setAvatarVersion((v) => v + 1);
      window.dispatchEvent(new Event('shb:shell-refresh'));
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setAvatarBusy(false);
    }
  }

  return (
    <div className="space-y-6" data-testid="profile-page">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-navy-500">
            Customer profile
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy-950">
            {dict.dash.prof.title}
          </h1>
          <p className="mt-1 text-sm text-navy-600">
            Keep your contact and mailing details up to date for statements and account notices.
          </p>
        </div>
        <LiveDateTime
          timeZone={profile?.timezone || 'America/New_York'}
          testId="profile-clock"
          className="text-xs font-semibold tabular-nums text-navy-500"
        />
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </div>
      )}
      {msg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4" />
          {msg}
        </div>
      )}

      {!profile ? (
        <div className="panel p-10 text-center text-sm text-navy-600">{dict.common.loading}</div>
      ) : (
        <>
          {/* Account summary card */}
          <section className="panel overflow-hidden">
            <div className="bg-[#0a2242] px-6 py-5 text-white sm:px-8">
              <div className="flex flex-wrap items-center gap-5">
                {previewUrl || profile.avatarAssetId ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={
                      previewUrl ||
                      `/api/profile/avatar/${encodeURIComponent(profile.avatarAssetId!)}?v=${avatarVersion}`
                    }
                    alt={profile.fullName}
                    className="h-20 w-20 rounded-2xl object-cover ring-2 ring-[#e7b84f]/60"
                    data-testid="profile-photo"
                  />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-white/10 text-[#e7b84f]">
                    <UserCircle className="h-10 w-10" aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-2xl font-bold tracking-tight">
                    {profile.fullName}
                  </h2>
                  <p className="mt-1 truncate text-sm text-white/75" dir="ltr">
                    {profile.email}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ${
                        profile.emailVerifiedAt
                          ? 'bg-emerald-400/20 text-emerald-200'
                          : 'bg-amber-400/20 text-amber-100'
                      }`}
                    >
                      <Mail className="h-3 w-3" />
                      {profile.emailVerifiedAt ? dict.common.verified : dict.common.pending}
                    </span>
                    {profile.identityVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#e7b84f]/20 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-[#f0ca70]">
                        <ShieldCheck className="h-3 w-3" />
                        Identity verified
                      </span>
                    )}
                    {profile.twoFactorEnabled && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-white/90">
                        2FA on
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-start justify-between gap-4 border-t border-navy-100 px-6 py-5 sm:px-8">
              <div className="max-w-md">
                <p className="text-xs font-bold text-navy-800">{dict.dash.prof.photo}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-navy-500">
                  {dict.dash.prof.photoHint}
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-label={dict.dash.prof.photo}
                  onChange={(e) => onPickPhoto(e.target.files?.[0] || null)}
                  className="mt-3 block w-full text-xs text-navy-700 file:mr-3 file:rounded-lg file:border-0 file:bg-navy-100 file:px-3 file:py-2 file:text-xs file:font-bold file:text-navy-900"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!file || avatarBusy}
                  onClick={uploadAvatar}
                  className="btn-primary !px-3 !py-2 text-xs"
                  data-testid="avatar-upload-btn"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {profile.avatarAssetId ? dict.dash.prof.change : dict.dash.prof.upload}
                </button>
                {profile.avatarAssetId && (
                  <button
                    type="button"
                    disabled={avatarBusy}
                    onClick={removeAvatar}
                    className="btn-outline !px-3 !py-2 text-xs"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {dict.dash.prof.remove}
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Personal & contact */}
          <form onSubmit={saveProfile} className="space-y-5" data-testid="profile-form">
            <section className="panel p-6 sm:p-8">
              <div className="flex items-center gap-2 border-b border-navy-100 pb-4">
                <UserCircle className="h-5 w-5 text-[#173c70]" />
                <div>
                  <h2 className="font-display text-lg font-bold text-navy-950">Personal information</h2>
                  <p className="text-xs text-navy-500">Name and preferred contact details on file</p>
                </div>
              </div>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="prof-fullName" className="field-label">{dict.dash.prof.fullName}</label>
                  <input
                    id="prof-fullName"
                    disabled={profile.identityVerified}
                    value={form.fullName}
                    onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                    className="field-input disabled:bg-navy-50 disabled:text-navy-500"
                  />
                  {profile.identityVerified && (
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-navy-600">
                      <ShieldCheck className="h-3 w-3" />
                      {dict.errors.NAME_LOCKED_KYC}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="prof-nickname" className="field-label">{dict.dash.prof.nickname}</label>
                  <input
                    id="prof-nickname"
                    value={form.nickname}
                    maxLength={40}
                    onChange={(e) => setForm((p) => ({ ...p, nickname: e.target.value }))}
                    className="field-input"
                  />
                  {fieldErr.nickname && <p className="mt-1 text-xs text-red-600">{fieldErr.nickname}</p>}
                </div>
                <div>
                  <label htmlFor="prof-phone" className="field-label">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3 w-3" /> {dict.common.phone}
                    </span>
                  </label>
                  <input
                    id="prof-phone"
                    dir="ltr"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    className="field-input"
                  />
                  {fieldErr.phone && <p className="mt-1 text-xs text-red-600">{fieldErr.phone}</p>}
                </div>
                <div>
                  <label htmlFor="prof-country" className="field-label">{dict.common.country}</label>
                  <select
                    id="prof-country"
                    value={form.country}
                    onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
                    className="field-input"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {countryName(c.code) || c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            <section className="panel p-6 sm:p-8">
              <div className="flex items-center gap-2 border-b border-navy-100 pb-4">
                <MapPin className="h-5 w-5 text-[#173c70]" />
                <div>
                  <h2 className="font-display text-lg font-bold text-navy-950">Mailing address</h2>
                  <p className="text-xs text-navy-500">Used for statements and official correspondence</p>
                </div>
              </div>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="prof-addr1" className="field-label">{dict.dash.prof.addr1}</label>
                  <input
                    id="prof-addr1"
                    value={form.addressLine1}
                    onChange={(e) => setForm((p) => ({ ...p, addressLine1: e.target.value }))}
                    className="field-input"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="prof-addr2" className="field-label">{dict.dash.prof.addr2}</label>
                  <input
                    id="prof-addr2"
                    value={form.addressLine2}
                    onChange={(e) => setForm((p) => ({ ...p, addressLine2: e.target.value }))}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="prof-city" className="field-label">{dict.dash.prof.city}</label>
                  <input
                    id="prof-city"
                    value={form.city}
                    onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="prof-region" className="field-label">{dict.dash.prof.region}</label>
                  <input
                    id="prof-region"
                    value={form.region}
                    onChange={(e) => setForm((p) => ({ ...p, region: e.target.value }))}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="prof-postal" className="field-label">{dict.dash.prof.postal}</label>
                  <input
                    id="prof-postal"
                    value={form.postalCode}
                    onChange={(e) => setForm((p) => ({ ...p, postalCode: e.target.value }))}
                    className="field-input"
                  />
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 pt-5">
                <p className="max-w-lg text-xs text-navy-600">
                  Please confirm your address matches official identification records on file with the bank.
                </p>
                <button
                  type="submit"
                  disabled={busy}
                  className="btn-primary"
                  data-testid="profile-save-btn"
                >
                  {busy ? dict.common.loading : dict.dash.prof.save}
                </button>
              </div>
            </section>
          </form>

          {/* Email change */}
          <form onSubmit={saveEmailChange} className="panel p-6 sm:p-8" data-testid="email-change-form">
            <div className="flex items-center gap-2 border-b border-navy-100 pb-4">
              <Mail className="h-5 w-5 text-[#173c70]" />
              <div>
                <h2 className="font-display text-lg font-bold text-navy-950">{dict.dash.prof.newEmail}</h2>
                <p className="text-xs text-navy-500">{dict.dash.prof.emailHint}</p>
              </div>
            </div>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-email-current" className="field-label">{dict.common.email}</label>
                <input
                  id="prof-email-current"
                  value={profile.email}
                  readOnly
                  dir="ltr"
                  className="field-input bg-navy-50 text-navy-600"
                />
                {profile.pendingEmail && (
                  <p
                    className="mt-1 text-[11px] font-semibold text-amber-700"
                    data-testid="email-pending-notice"
                  >
                    {dict.dash.prof.emailPendingLabel}:{' '}
                    <span dir="ltr">{profile.pendingEmail}</span>
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="prof-email-new" className="field-label">{dict.dash.prof.newEmail}</label>
                <input
                  id="prof-email-new"
                  type="email"
                  dir="ltr"
                  value={emailForm.email}
                  onChange={(e) => setEmailForm((p) => ({ ...p, email: e.target.value }))}
                  className="field-input"
                />
                {emailFieldErr && <p className="mt-1 text-xs text-red-600">{emailFieldErr}</p>}
              </div>
              <div>
                <label htmlFor="prof-email-pw" className="field-label">{dict.dash.sec.curPw}</label>
                <input
                  id="prof-email-pw"
                  type="password"
                  value={emailForm.currentPassword}
                  onChange={(e) => setEmailForm((p) => ({ ...p, currentPassword: e.target.value }))}
                  className="field-input"
                  autoComplete="current-password"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={emailBusy || !emailForm.email.trim() || !emailForm.currentPassword}
              className="btn-outline mt-6"
              data-testid="email-change-btn"
            >
              {emailBusy ? dict.common.loading : dict.dash.prof.emailSendVerify}
            </button>
          </form>
        </>
      )}
    </div>
  );
}
