'use client';

import type { Dictionary } from '@/i18n';

export class ApiClientError extends Error {
  status: number;
  code: string;
  fieldErrors: Record<string, string>;
  details: Record<string, unknown>;

  constructor(status: number, code: string, message?: string, fieldErrors?: Record<string, string>, details?: Record<string, unknown>) {
    super(message || code);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors || {};
    this.details = details || {};
  }
}

let csrfPromise: Promise<string> | null = null;

function readCookieToken(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const part = document.cookie.split(';').map((s) => s.trim()).find((s) => s.startsWith(`${name}=`));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : null;
}

async function getCsrfToken(forceNew = false): Promise<string> {
  if (!forceNew) {
    const fromCookie = readCookieToken('shb_csrf');
    if (fromCookie) return fromCookie;
    if (csrfPromise) return csrfPromise;
  }
  csrfPromise = (async () => {
    const res = await fetch('/api/auth/csrf', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) {
      csrfPromise = null;
      throw new ApiClientError(res.status, 'CSRF_INVALID');
    }
    const data = (await res.json()) as { csrfToken: string };
    return data.csrfToken;
  })();
  try {
    return await csrfPromise;
  } catch (err) {
    csrfPromise = null;
    throw err;
  }
}

export interface ApiFetchOptions {
  method?: string;
  body?: unknown;
  formData?: FormData;
  headers?: Record<string, string>;
  retryOnCsrf?: boolean;
}

export async function apiFetch<T = Record<string, unknown>>(path: string, opts: ApiFetchOptions = {}): Promise<T> {
  if (!path.startsWith('/')) {
    throw new Error('Client API requests must use relative paths only.');
  }
  const method = (opts.method || (opts.body !== undefined || opts.formData ? 'POST' : 'GET')).toUpperCase();
  const headers: Record<string, string> = { ...(opts.headers || {}) };
  const safe = method === 'GET' || method === 'HEAD' || method === 'OPTIONS';

  if (!safe) {
    headers['x-csrf-token'] = await getCsrfToken();
  }

  let payload: BodyInit | undefined;
  if (opts.formData) {
    payload = opts.formData;
  } else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(opts.body);
  }

  const res = await fetch(path, {
    method,
    headers,
    body: payload,
    credentials: 'same-origin',
    cache: safe ? 'no-store' : 'default',
  });

  if (res.status === 204) return {} as T;

  const contentType = res.headers.get('content-type') || '';
  let data: Record<string, unknown> = {};
  if (contentType.includes('application/json')) {
    try {
      data = (await res.json()) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }

  if (!res.ok) {
    if (!safe && res.status === 403 && opts.retryOnCsrf !== false) {
      const errObj = (data.error || {}) as Record<string, unknown>;
      const code = String(errObj.code || '');
      if (code === 'CSRF_INVALID' || code === 'CSRF_ORIGIN_MISMATCH') {
        await getCsrfToken(true);
        return apiFetch<T>(path, { ...opts, retryOnCsrf: false });
      }
    }
    const errObj = (data.error && typeof data.error === 'object' ? data.error : data) as Record<string, unknown>;
    const code = typeof errObj.code === 'string' ? errObj.code : `HTTP_${res.status}`;
    const rawFieldErrors = (errObj.fieldErrors || (data as Record<string, unknown>).fieldErrors) as unknown;
    let fieldErrors: Record<string, string> = {};
    if (rawFieldErrors && typeof rawFieldErrors === 'object' && !Array.isArray(rawFieldErrors)) {
      fieldErrors = rawFieldErrors as Record<string, string>;
    }
    throw new ApiClientError(res.status, code, typeof errObj.message === 'string' ? errObj.message : code, fieldErrors, errObj);
  }

  return data as T;
}

/** Error mapping contract: dict.errors[code] || dict.common.errorGeneric */
export function errorMessage(dict: Dictionary, err: unknown): string {
  const code = err instanceof ApiClientError ? err.code : '';
  const dictErrors = dict.errors as unknown as Record<string, string>;
  const phoneErrors: Record<string, string> = {
    PHONE_VERIFICATION_NOT_CONFIGURED: 'Phone verification is not configured yet. The site administrator must add the Twilio Verify credentials before new accounts can be created.',
    PHONE_VERIFICATION_DELIVERY_FAILED: 'We could not send or check the SMS code. Please try again later.',
    PHONE_NOT_VERIFIED: 'Verify your phone number before signing in.',
    INVALID_VERIFICATION_CODE: 'The SMS code is invalid or expired. Request a new code and try again.',
  };
  return dictErrors[code] || phoneErrors[code] || dict.common.errorGeneric;
}

export function fieldErrorMessage(dict: Dictionary, codeOrMessage: string): string {
  const validation = dict.validation as Record<string, string>;
  const code = codeOrMessage.startsWith('validation') && codeOrMessage.length > 10
    ? codeOrMessage.slice(10).charAt(0).toLowerCase() + codeOrMessage.slice(11)
    : codeOrMessage;
  return validation[code] || dict.common.errorGeneric;
}

export function clearCsrfCache(): void {
  csrfPromise = null;
}
