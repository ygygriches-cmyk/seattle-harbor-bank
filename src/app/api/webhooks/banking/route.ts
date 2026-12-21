import { apiRoute } from '@/lib/api';
import { handleBankingWebhook } from '@/lib/webhooks';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  const rawBody = await req.text();
  const signature = req.headers.get('x-shb-signature');
  const timestamp = req.headers.get('x-shb-timestamp');
  return handleBankingWebhook({ rawBody, signature, timestamp });
}, { csrf: false });
