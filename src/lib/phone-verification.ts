import { ApiError } from '@/lib/errors';

function twilioConfig() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const serviceSid = process.env.TWILIO_VERIFY_SERVICE_SID;
  if (!accountSid || !authToken || !serviceSid) {
    throw new ApiError(503, 'PHONE_VERIFICATION_NOT_CONFIGURED');
  }
  return { accountSid, authToken, serviceSid };
}

async function twilioRequest(path: string, values: Record<string, string>) {
  const { accountSid, authToken, serviceSid } = twilioConfig();
  const body = new URLSearchParams(values);
  const response = await fetch(
    `https://verify.twilio.com/v2/Services/${serviceSid}/${path}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
      cache: 'no-store',
    },
  );
  const data = await response.json().catch(() => ({})) as { status?: string; message?: string };
  if (!response.ok) {
    console.error('Twilio Verify request failed:', response.status);
    throw new ApiError(502, 'PHONE_VERIFICATION_DELIVERY_FAILED');
  }
  return data;
}

export function isPhoneVerificationConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_VERIFY_SERVICE_SID,
  );
}

export async function sendPhoneVerification(to: string): Promise<void> {
  await twilioRequest('Verifications', { To: to, Channel: 'sms' });
}

export async function checkPhoneVerification(to: string, code: string): Promise<boolean> {
  const result = await twilioRequest('VerificationCheck', { To: to, Code: code });
  return result.status === 'approved';
}
