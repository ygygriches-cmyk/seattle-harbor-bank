export function isSandboxAllowed(): boolean {
  // Hard-disable simulated financial rails on Vercel deployments even if a flag is misconfigured.
  return process.env.ALLOW_SANDBOX_PROVIDER === 'true' && process.env.VERCEL !== '1';
}

export function isLiveBankingConfigured(): boolean {
  return Boolean(
    process.env.BANKING_PROVIDER_API_URL &&
      process.env.BANKING_PROVIDER_API_KEY &&
      process.env.BANKING_PROVIDER_WEBHOOK_SECRET,
  );
}

export function isLiveCardProviderConfigured(): boolean {
  return Boolean(process.env.CARD_PROVIDER_API_URL && process.env.CARD_PROVIDER_API_KEY);
}

export function externalPaymentsEnabledFor(user: { isSandbox: boolean }): boolean {
  if (user.isSandbox) return isSandboxAllowed();
  return isLiveBankingConfigured();
}

export function cardIssuanceEnabledFor(user: { isSandbox: boolean }): boolean {
  if (user.isSandbox) return isSandboxAllowed();
  return isLiveCardProviderConfigured();
}

export function getWebhookSecret(isSandboxEvent = false): string | null {
  if (process.env.BANKING_PROVIDER_WEBHOOK_SECRET) {
    return process.env.BANKING_PROVIDER_WEBHOOK_SECRET;
  }
  if (isSandboxEvent && isSandboxAllowed()) {
    return 'local-sandbox-webhook-secret-not-for-production';
  }
  return null;
}
