import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import {
  lockAndResetDb,
  unlockTestDb,
  truncateAll,
  db,
  createRealUser,
  createCustomerAccount,
  jsonRequest,
  bodyJson,
  STRONG_PASSWORD,
} from './helpers';
import {
  hashPassword,
  verifyPassword,
  encryptField,
  decryptField,
  generateTwoFactorSecret,
  verifyTotp,
  generateRecoveryCodes,
  base32Decode,
} from '../src/lib/crypto';
import { apiRoute } from '../src/lib/api';
import { createSessionForUser, requireRole } from '../src/lib/auth';
import { POST as cardsPost, GET as cardsGet } from '../src/app/api/cards/route';
import { GET as cardDetailsGet } from '../src/app/api/cards/[id]/details/route';
import { POST as stepUpPost } from '../src/app/api/security/step-up/route';

before(async () => {
  await lockAndResetDb();
});

beforeEach(async () => {
  await truncateAll();
});

after(async () => {
  await unlockTestDb();
});

function computeTotp(secret: string, atMs = Date.now()): string {
  const key = base32Decode(secret);
  const counter = Math.floor(atMs / 30_000);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', Buffer.from(key)).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const binary = ((hmac[offset] & 0x7f) << 24) | ((hmac[offset + 1] & 0xff) << 16) | ((hmac[offset + 2] & 0xff) << 8) | (hmac[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

test('BCrypt password hashing, AES-256-GCM field encryption, and TOTP + recovery codes work correctly', async () => {
  const hash = await hashPassword(STRONG_PASSWORD);
  assert.match(hash, /^\$2[aby]\$/);
  assert.ok(!hash.includes(STRONG_PASSWORD));
  assert.equal(await verifyPassword(STRONG_PASSWORD, hash), true);
  assert.equal(await verifyPassword('WrongPassword12345', hash), false);

  const plaintext = JSON.stringify({ accountNumber: '123456789012', routing: '021000021' });
  const enc = encryptField(plaintext);
  assert.ok(enc.startsWith('v1.'));
  assert.ok(!enc.includes('123456789012'));
  assert.notEqual(encryptField(plaintext), enc); // random IV
  assert.equal(decryptField(enc), plaintext);
  const parts = enc.split('.');
  const tamperedData = Buffer.from(parts[3], 'base64url');
  tamperedData[0] ^= 0xff;
  const tampered = [...parts.slice(0, 3), tamperedData.toString('base64url')].join('.');
  assert.throws(() => decryptField(tampered));

  const secret = generateTwoFactorSecret();
  const goodCode = computeTotp(secret);
  assert.match(goodCode, /^\d{6}$/);
  assert.equal(verifyTotp(goodCode, secret), true);
  const badCode = goodCode === '000000' ? '111111' : '000000';
  assert.equal(verifyTotp(badCode, secret), false);

  const codes = generateRecoveryCodes(10);
  assert.equal(codes.length, 10);
  assert.equal(new Set(codes).size, 10);
  for (const code of codes) assert.match(code, /^[A-Z0-9]{5}-[A-Z0-9]{5}$/);
});

test('CSRF double-submit and origin enforcement via apiRoute wrapper', async () => {
  const handler = apiRoute(async () => ({ ok: true }), { csrf: true });
  const csrf = 'csrf-token-abcdefghijklmno123';

  const noHeader = await handler(
    new NextRequest('http://127.0.0.1:3000/test', {
      method: 'POST',
      headers: { origin: 'http://127.0.0.1:3000', host: '127.0.0.1:3000', cookie: `shb_csrf=${csrf}`, 'content-type': 'application/json' },
      body: '{}',
    }),
  );
  assert.equal(noHeader.status, 403);

  const badOrigin = await handler(
    new NextRequest('http://127.0.0.1:3000/test', {
      method: 'POST',
      headers: {
        host: '127.0.0.1:3000',
        origin: 'https://evil.example',
        cookie: `shb_csrf=${csrf}`,
        'x-csrf-token': csrf,
        'content-type': 'application/json',
      },
      body: '{}',
    }),
  );
  assert.equal(badOrigin.status, 403);

  const valid = await handler(
    new NextRequest('http://127.0.0.1:3000/test', {
      method: 'POST',
      headers: {
        origin: 'http://127.0.0.1:3000',
        host: '127.0.0.1:3000',
        cookie: `shb_csrf=${csrf}`,
        'x-csrf-token': csrf,
        'content-type': 'application/json',
      },
      body: '{}',
    }),
  );
  assert.equal(valid.status, 200);
  assert.deepEqual(await bodyJson(valid), { ok: true });
});

test('RBAC: CUSTOMER role is denied staff-only endpoints while ADMIN/SUPPORT pass requireRole', async () => {
  const customer = await createRealUser({ role: 'CUSTOMER' });
  const support = await createRealUser({ role: 'SUPPORT' });
  const admin = await createRealUser({ role: 'ADMIN' });

  const custSess = await createSessionForUser(customer.id, new Request('http://127.0.0.1:3000/', { headers: { 'user-agent': 'node-test' } }));
  const supSess = await createSessionForUser(support.id, new Request('http://127.0.0.1:3000/', { headers: { 'user-agent': 'node-test' } }));
  const admSess = await createSessionForUser(admin.id, new Request('http://127.0.0.1:3000/', { headers: { 'user-agent': 'node-test' } }));

  const cookieFor = (tok: string) => new Request('http://127.0.0.1:3000/api/admin/support/x', { headers: { cookie: `shb_session=${tok}` } });

  await assert.rejects(requireRole(cookieFor(custSess.token), ['SUPPORT']), (err: { code?: string }) => err.code === 'FORBIDDEN');
  assert.equal((await requireRole(cookieFor(supSess.token), ['SUPPORT'])).user.id, support.id);
  assert.equal((await requireRole(cookieFor(admSess.token), ['ADMIN'])).user.id, admin.id);
});

test('real cards without live issuer remain PENDING (never issued); sandbox step-up + reveal decrypts non-working card details', async () => {
  const realUser = await createRealUser();
  const realAcct = await createCustomerAccount({ userId: realUser.id, type: 'CHECKING', name: 'Checking' });
  const realSess = await createSessionForUser(realUser.id, new Request('http://127.0.0.1:3000/'));

  const reqRes = await cardsPost(
    jsonRequest('/api/cards', 'POST', { accountId: realAcct.id, type: 'VIRTUAL', nickname: 'Online' }, { token: realSess.token }),
  );
  assert.equal(reqRes.status, 200);
  const reqJson = await bodyJson<{ card: { status: string; last4: string | null; isSandbox: boolean; maskedNumber: string | null }; notice: string | null }>(reqRes);
  assert.equal(reqJson.card.status, 'PENDING');
  assert.equal(reqJson.card.last4, null);
  assert.equal(reqJson.card.isSandbox, false);
  assert.equal(reqJson.notice, 'CARD_PROVIDER_NOT_CONFIGURED');

  const listReal = await bodyJson<{ cardIssuanceEnabled: boolean; cards: Array<{ status: string }> }>(
    await cardsGet(jsonRequest('/api/cards', 'GET', undefined, { token: realSess.token })),
  );
  assert.equal(listReal.cardIssuanceEnabled, false);
  assert.equal(listReal.cards[0].status, 'PENDING');

  // Real user cannot fetch details on an unissued card even with stepUpAt -> 409 CARD_NOT_ISSUED.
  await db().session.update({ where: { id: realSess.session.id }, data: { stepUpAt: new Date() } });
  const realDetails = await cardDetailsGet(
    jsonRequest(`/api/cards/${reqJson.card['id' as never] || ''}`, 'GET', undefined, { token: realSess.token }),
    { params: Promise.resolve({ id: (reqJson.card as unknown as { id: string }).id }) },
  );
  assert.equal(realDetails.status, 409);

  // Sandbox user without step-up gets 403 STEP_UP_REQUIRED on details; after sandboxConfirm step-up it reveals decrypted sandbox test data.
  const { createSandboxExplorer } = await import('../src/lib/sandbox');
  const sbx = await createSandboxExplorer({ language: 'en', country: 'US' });
  const sbxSess = await createSessionForUser(sbx.user.id, new Request('http://127.0.0.1:3000/'));
  const sbxCard = await db().card.findFirstOrThrow({ where: { userId: sbx.user.id, type: 'VIRTUAL' } });

  const noStep = await cardDetailsGet(
    jsonRequest(`/api/cards/${sbxCard.id}/details`, 'GET', undefined, { token: sbxSess.token }),
    { params: Promise.resolve({ id: sbxCard.id }) },
  );
  assert.equal(noStep.status, 403);
  assert.equal((await bodyJson<{ error: { code: string } }>(noStep)).error.code, 'STEP_UP_REQUIRED');

  const stepRes = await stepUpPost(
    jsonRequest('/api/security/step-up', 'POST', { sandboxConfirm: true }, { token: sbxSess.token }),
  );
  assert.equal(stepRes.status, 200);

  const okDetails = await cardDetailsGet(
    jsonRequest(`/api/cards/${sbxCard.id}/details`, 'GET', undefined, { token: sbxSess.token }),
    { params: Promise.resolve({ id: sbxCard.id }) },
  );
  assert.equal(okDetails.status, 200);
  assert.match(okDetails.headers.get('cache-control') || '', /no-store/);
  const detBody = await bodyJson<{ details: { cardNumber: string; cvv: string; isSandbox: boolean; notice: string } }>(okDetails);
  assert.equal(detBody.details.isSandbox, true);
  assert.match(detBody.details.cardNumber.replace(/\D/g, ''), /^\d{12,19}$/);
  assert.equal(detBody.details.cvv, '123');
});

test('localization: all 14 locale dictionaries are complete with exact 716 keys, RTL only for ar, $800,000.00 preserved', () => {
  const localesDir = path.join(process.cwd(), 'src', 'i18n', 'locales');
  const codes = ['en', 'fr', 'es', 'pt', 'de', 'it', 'nl', 'ar', 'zh', 'ja', 'yo', 'ig', 'ha', 'sw'];
  const files = readdirSync(localesDir).filter((f) => f.endsWith('.json'));
  assert.equal(files.length, 14);

  const flatten = (o: Record<string, unknown>, p = ''): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(o)) {
      const key = p ? `${p}.${k}` : k;
      if (v && typeof v === 'object') Object.assign(out, flatten(v as Record<string, unknown>, key));
      else out[key] = String(v);
    }
    return out;
  };

  const enFlat = flatten(JSON.parse(readFileSync(path.join(localesDir, 'en.json'), 'utf8')));
  assert.equal(Object.keys(enFlat).length, 716);

  for (const code of codes) {
    const dict = JSON.parse(readFileSync(path.join(localesDir, `${code}.json`), 'utf8'));
    const flat = flatten(dict);
    assert.deepEqual(Object.keys(flat).sort(), Object.keys(enFlat).sort());
    assert.equal(dict.meta.dir, code === 'ar' ? 'rtl' : 'ltr');
    assert.equal(dict.brand.name, 'Seattle Harbor Bank');
    for (const k of Object.keys(enFlat).filter((k) => enFlat[k].includes('$800,000.00'))) {
      assert.ok(flat[k].includes('$800,000.00'), `${code} ${k} preserves $800,000.00`);
    }
  }
});
