import Stripe from 'stripe';
import { getUncachableStripeClient } from '../stripeClient.js';

export async function createPaymentIntent(amount: number, currency = 'usd', metadata: Record<string, string> = {}) {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Payment amount must be a positive integer in the smallest currency unit');
  const stripe = await getUncachableStripeClient();
  return stripe.paymentIntents.create({
    amount,
    currency: currency.toLowerCase(),
    automatic_payment_methods: { enabled: true },
    metadata,
  });
}

export async function createStripeCustomer(email: string, userId: string) {
  const stripe = await getUncachableStripeClient();
  return stripe.customers.create({ email, metadata: { userId } });
}

export async function getPaymentIntent(id: string) {
  if (!id) throw new Error('Payment intent is required');
  const stripe = await getUncachableStripeClient();
  return stripe.paymentIntents.retrieve(id);
}