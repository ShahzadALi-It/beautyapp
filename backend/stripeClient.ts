import Stripe from 'stripe';
import { StripeSync } from 'stripe-replit-sync';

export async function getStripeCredentials(): Promise<{ secretKey: string; publishableKey?: string; webhookSecret?: string }> {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY
    ? `repl ${process.env.REPL_IDENTITY}`
    : process.env.WEB_REPL_RENEWAL
      ? `depl ${process.env.WEB_REPL_RENEWAL}`
      : null;
  if (!hostname || !xReplitToken) throw new Error('Stripe integration environment is unavailable. Connect Stripe in Replit Integrations.');
  const response = await fetch(`https://${hostname}/api/v2/connection?include_secrets=true&connector_names=stripe`, {
    headers: { Accept: 'application/json', X_REPLIT_TOKEN: xReplitToken },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Unable to load Stripe connection (${response.status})`);
  const data = await response.json() as any;
  const settings = data.items?.[0]?.settings;
  if (!settings?.secret_key) throw new Error('Stripe is connected but no secret key is available');
  return {
    secretKey: settings.secret_key,
    publishableKey: settings.publishable_key || settings.publishableKey,
    webhookSecret: settings.webhook_secret,
  };
}

export async function getStripePublishableKey() {
  const { publishableKey } = await getStripeCredentials();
  if (!publishableKey) throw new Error('Stripe is connected but no publishable key is available');
  return publishableKey;
}

export async function getUncachableStripeClient() {
  const { secretKey } = await getStripeCredentials();
  return new Stripe(secretKey);
}

export async function getStripeSync() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required for Stripe sync');
  const { secretKey, webhookSecret } = await getStripeCredentials();
  return new StripeSync({
    poolConfig: { connectionString: databaseUrl },
    stripeSecretKey: secretKey,
    stripeWebhookSecret: webhookSecret || '',
  });
}