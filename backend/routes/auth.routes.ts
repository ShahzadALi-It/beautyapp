import { eq } from 'drizzle-orm';
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { db } from '../db.js';
import { users } from '../schema.js';
import {
  authenticate, createSession, createUser, deleteSession, getUserById, userFromRow,
} from '../services/authService.js';

const router = Router();
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  maxAge: 7 * 86_400_000,
  path: '/',
};

router.get('/me', async (req, res) => res.json({ success: true, data: req.user || null }));

router.post('/login', async (req, res, next) => {
  try {
    const user = await authenticate(String(req.body.email || ''), String(req.body.password || ''));
    if (!user) return res.status(401).json({ success: false, error: 'Invalid email or password' });
    const token = await createSession(user.id);
    res.cookie('purelis_session', token, cookieOptions);
    res.json({ success: true, data: user });
  } catch (error) { next(error); }
});

router.post('/register', async (req, res, next) => {
  try {
    const user = await createUser(req.body);
    const token = await createSession(user.id);
    res.cookie('purelis_session', token, cookieOptions);
    res.status(201).json({ success: true, data: user });
  } catch (error: any) {
    if (error?.code === '23505') return res.status(409).json({ success: false, error: 'Email is already registered' });
    next(error);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const cookieHeader = req.headers.cookie || '';
    const token = cookieHeader.split(';').map((item) => item.trim().split('=')).find(([key]) => key === 'purelis_session')?.[1];
    await deleteSession(token);
    res.clearCookie('purelis_session', { path: '/' });
    res.json({ success: true, data: null });
  } catch (error) { next(error); }
});

router.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const current = await getUserById(req.user!.id);
    if (!current) return res.status(404).json({ success: false, error: 'User not found' });
    const data = { ...(current.data as Record<string, unknown>), ...req.body, id: current.id };
    const [row] = await db.update(users).set({
      firstName: req.body.firstName ? String(req.body.firstName) : current.firstName,
      lastName: req.body.lastName ? String(req.body.lastName) : current.lastName,
      data,
      updatedAt: new Date(),
    }).where(eq(users.id, current.id)).returning();
    res.json({ success: true, data: userFromRow(row) });
  } catch (error) { next(error); }
});

export default router;