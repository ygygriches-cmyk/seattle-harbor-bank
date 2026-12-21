import { apiRoute } from '@/lib/api';
import { db } from '@/lib/db';
import {
  isLiveBankingConfigured,
  isLiveCardProviderConfigured,
  isSandboxAllowed,
} from '@/lib/provider-config';
import { isEmailDeliveryConfigured } from '@/lib/email';
import { imageStorageStatus } from '@/lib/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async () => {
  let databaseConnected = false;
  try {
    await db().$queryRaw`SELECT 1 AS "ok"`;
    databaseConnected = true;
  } catch {
    databaseConnected = false;
  }
  return {
    databaseConnected,
    emailDeliveryConfigured: isEmailDeliveryConfigured(),
    externalBankingMode: isLiveBankingConfigured() ? 'live' : 'not-configured',
    cardIssuingMode: isLiveCardProviderConfigured() ? 'live' : 'not-configured',
    imageStorage: imageStorageStatus(),
    sandboxAvailable: isSandboxAllowed(),
  };
}, { csrf: false });
