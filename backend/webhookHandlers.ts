import { getStripeSync } from './stripeClient.js';

export async function processStripeWebhook(payload: Buffer, signature: string) {
  if (!Buffer.isBuffer(payload)) throw new Error('Stripe webhook payload must be a raw Buffer');
  const sync = await getStripeSync();
  await sync.processWebhook(payload, signature);
}