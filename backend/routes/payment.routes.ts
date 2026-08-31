import { Router } from 'express';
import { createPaymentIntent } from '../services/stripeService.js';
import { processStripeWebhook } from '../webhookHandlers.js';

const router = Router();

router.post('/create-payment-intent', async (req, res, next) => {
  try {
    const amount = Math.round(Number(req.body.amount) * 100);
    const paymentIntent = await createPaymentIntent(amount, String(req.body.currency || 'usd'), req.body.metadata || {});
    res.json({ success: true, data: { clientSecret: paymentIntent.client_secret, paymentIntentId: paymentIntent.id, amount: paymentIntent.amount, currency: paymentIntent.currency } });
  } catch (error) { next(error); }
});

router.post('/stripe/webhook', async (req, res, next) => {
  try {
    const signature = req.headers['stripe-signature'];
    if (!signature) return res.status(400).json({ success: false, error: 'Missing stripe-signature' });
    await processStripeWebhook(req.body as Buffer, Array.isArray(signature) ? signature[0] : signature);
    res.json({ received: true });
  } catch (error) { next(error); }
});

export default router;