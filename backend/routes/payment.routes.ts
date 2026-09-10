import { Router } from 'express';
import { calculateOrderTotals } from '../services/catalogService.js';
import { getStripePublishableKey } from '../stripeClient.js';
import { createPaymentIntent } from '../services/stripeService.js';
import { processStripeWebhook } from '../webhookHandlers.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/payment-config', async (_req, res, next) => {
  try {
    res.json({ success: true, data: { publishableKey: await getStripePublishableKey() } });
  } catch (error) { next(error); }
});

router.post('/create-payment-intent', requireAuth, async (req, res, next) => {
  try {
    const totals = await calculateOrderTotals(req.body);
    const paymentIntent = await createPaymentIntent(
      Math.round(totals.totalAmount * 100),
      String(req.body.currency || 'usd'),
      { userId: req.user!.id },
    );
    res.json({
      success: true,
      data: {
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
        amount: paymentIntent.amount,
        currency: paymentIntent.currency,
        totals,
      },
    });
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