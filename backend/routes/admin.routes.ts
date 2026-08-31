import { eq } from 'drizzle-orm';
import { Router } from 'express';
import { requireAdmin, requireStaff } from '../middleware/auth.js';
import { db } from '../db.js';
import { users } from '../schema.js';
import { getAnalytics } from '../services/catalogService.js';
import { userFromRow } from '../services/authService.js';

const router = Router();
router.use(requireStaff);

router.get('/analytics', async (_req, res, next) => {
  try { res.json({ success: true, data: await getAnalytics() }); } catch (error) { next(error); }
});

router.get('/users', async (_req, res, next) => {
  try {
    const rows = await db.select().from(users);
    res.json({ success: true, data: rows.map(userFromRow) });
  } catch (error) { next(error); }
});

router.patch('/users/:id/role', requireAdmin, async (req, res, next) => {
  try {
    const [row] = await db.update(users).set({ role: String(req.body.role), updatedAt: new Date() })
      .where(eq(users.id, req.params.id)).returning();
    if (!row) return res.status(404).json({ success: false, error: 'User not found' });
    res.json({ success: true, data: userFromRow(row) });
  } catch (error) { next(error); }
});

export default router;