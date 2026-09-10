import { Router } from 'express';
import {
  calculateOrderTotals, createOrder, deleteEntity, deleteProduct, getEntity, getProduct, getSettings,
  isEntityName, listEntity, listProducts, saveSettings, updateOrder,
  upsertEntity, upsertProduct,
} from '../services/catalogService.js';
import { requireAuth, requireStaff } from '../middleware/auth.js';
import { getPaymentIntent } from '../services/stripeService.js';

const router = Router();
const publicEntities = new Set(['categories', 'collections', 'banners', 'homepageSections', 'coupons', 'reviews', 'blogPosts', 'inventoryLogs']);

router.post('/homepageSections/bulk', requireStaff, async (req, res, next) => {
  try {
    const sections = Array.isArray(req.body.sections) ? req.body.sections : [];
    for (const section of sections) await upsertEntity('homepageSections', section);
    res.json({ success: true, data: null });
  } catch (error) { next(error); }
});

router.get('/products', async (req, res, next) => {
  try { res.json({ success: true, data: await listProducts(req.query as Record<string, string>) }); } catch (error) { next(error); }
});

router.get('/products/:idOrSlug', async (req, res, next) => {
  try {
    const data = await getProduct(req.params.idOrSlug);
    if (!data) return res.status(404).json({ success: false, error: 'Product not found' });
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.post('/products', requireStaff, async (req, res, next) => {
  try { res.status(req.body.id ? 200 : 201).json({ success: true, data: await upsertProduct(req.body) }); } catch (error) { next(error); }
});

router.patch('/products/:id', requireStaff, async (req, res, next) => {
  try { res.json({ success: true, data: await upsertProduct({ ...req.body, id: req.params.id }) }); } catch (error) { next(error); }
});

router.delete('/products/:id', requireStaff, async (req, res, next) => {
  try { await deleteProduct(req.params.id); res.json({ success: true, data: null }); } catch (error) { next(error); }
});

router.get('/orders', requireAuth, async (req, res, next) => {
  try {
    let data = await listEntity('orders');
    if (!['admin', 'manager', 'staff'].includes(req.user!.role)) {
      data = data.filter((row: any) => row.userId === req.user!.id || row.customerEmail === req.user!.email);
    }
    const limit = req.query.limit;
    res.json({ success: true, data: limit ? data.slice(0, Number(limit)) : data });
  } catch (error) { next(error); }
});

router.post('/orders', async (req, res, next) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, error: 'Authentication required' });
    const stripePaymentIntentId = String(req.body.stripePaymentIntentId || req.body.paymentIntentId || '');
    const paymentIntent = await getPaymentIntent(stripePaymentIntentId);
    if (paymentIntent.status !== 'succeeded') return res.status(402).json({ success: false, error: 'Payment has not succeeded' });
    const totals = await calculateOrderTotals({
      items: req.body.items,
      couponCode: req.body.couponCode,
      shippingMethod: req.body.shippingMethod === 'Priority Express 2-Day' ? 'express' : 'standard',
    });
    if (paymentIntent.amount !== Math.round(totals.totalAmount * 100)) {
      return res.status(409).json({ success: false, error: 'Cart pricing changed. Please review your order and try again.' });
    }
    const payload = {
      ...req.body,
      userId: req.user.id,
      customerEmail: req.user.email,
      stripePaymentIntentId,
      ...totals,
      totalAmount: totals.totalAmount,
      status: 'paid',
    };
    res.status(201).json({ success: true, data: await createOrder(payload) });
  } catch (error) { next(error); }
});

router.patch('/orders/:id', requireStaff, async (req, res, next) => {
  try {
    const data = await updateOrder(req.params.id, req.body);
    if (!data) return res.status(404).json({ success: false, error: 'Order not found' });
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.get('/:entity', async (req, res, next) => {
  try {
    const entity = req.params.entity;
    if (entity === 'settings') return res.json({ success: true, data: await getSettings() });
    if (!publicEntities.has(entity) || !isEntityName(entity)) return res.status(404).json({ success: false, error: 'Resource not found' });
    let data = await listEntity(entity as any);
    if (entity === 'orders') {
      const { userId, customerId, limit } = req.query;
      if (userId || customerId) data = data.filter((row: any) => row.userId === (userId || customerId) || row.customerId === (userId || customerId));
      if (limit) data = data.slice(0, Number(limit));
    }
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.get('/:entity/:id', async (req, res, next) => {
  try {
    const entity = req.params.entity;
    if (!publicEntities.has(entity) || !isEntityName(entity)) return res.status(404).json({ success: false, error: 'Resource not found' });
    const data = await getEntity(entity as any, req.params.id);
    if (!data) return res.status(404).json({ success: false, error: 'Resource not found' });
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.post('/:entity', async (req, res, next) => {
  try {
    const entity = req.params.entity;
    if (!publicEntities.has(entity) || !isEntityName(entity)) return res.status(404).json({ success: false, error: 'Resource not found' });
    if (entity === 'settings') {
      if (!req.user || !['admin', 'manager', 'staff'].includes(req.user.role)) return res.status(403).json({ success: false, error: 'Staff access required' });
      return res.json({ success: true, data: await saveSettings(req.body) });
    }
    if (entity === 'reviews' && !req.user) return res.status(403).json({ success: false, error: 'Authentication required' });
    if (entity !== 'reviews' && (!req.user || !['admin', 'manager', 'staff'].includes(req.user.role))) {
      return res.status(403).json({ success: false, error: 'Staff access required' });
    }
    res.status(201).json({ success: true, data: await upsertEntity(entity as any, req.body) });
  } catch (error) { next(error); }
});

router.patch('/:entity/:id', async (req, res, next) => {
  try {
    const entity = req.params.entity;
    if (!req.user || !['admin', 'manager', 'staff'].includes(req.user.role)) return res.status(403).json({ success: false, error: 'Staff access required' });
    if (entity === 'settings') return res.json({ success: true, data: await saveSettings(req.body) });
    if (!publicEntities.has(entity) || !isEntityName(entity)) return res.status(404).json({ success: false, error: 'Resource not found' });
    const data = entity === 'orders'
      ? await updateOrder(req.params.id, req.body)
      : await upsertEntity(entity as any, { ...req.body, id: req.params.id });
    if (!data) return res.status(404).json({ success: false, error: 'Resource not found' });
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

router.delete('/:entity/:id', async (req, res, next) => {
  try {
    const entity = req.params.entity;
    if (!req.user || !['admin', 'manager', 'staff'].includes(req.user.role)) return res.status(403).json({ success: false, error: 'Staff access required' });
    if (!publicEntities.has(entity) || !isEntityName(entity)) return res.status(404).json({ success: false, error: 'Resource not found' });
    await deleteEntity(entity as any, req.params.id);
    res.json({ success: true, data: null });
  } catch (error) { next(error); }
});

export default router;