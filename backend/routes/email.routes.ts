import { Router } from 'express';
import { sendOrderConfirmationEmail } from '../emailService.js';

const router = Router();

router.post('/send-order-email', async (req, res, next) => {
  try {
    const result = await sendOrderConfirmationEmail(req.body);
    res.json({ success: true, data: { messageId: result.messageId } });
  } catch (error) { next(error); }
});

export default router;