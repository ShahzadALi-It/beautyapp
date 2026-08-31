import type { NextFunction, Request, Response } from 'express';
import { userFromSession } from '../services/authService.js';

declare global {
  namespace Express {
    interface Request {
      user?: Record<string, any>;
    }
  }
}

export async function attachUser(req: Request, _res: Response, next: NextFunction) {
  try {
    const cookieHeader = req.headers.cookie || '';
    const token = cookieHeader.split(';').map((item) => item.trim().split('=')).find(([key]) => key === 'purelis_session')?.[1];
    req.user = await userFromSession(token) || undefined;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ success: false, error: 'Authentication required' });
  next();
}

export function requireStaff(req: Request, res: Response, next: NextFunction) {
  if (!req.user || !['admin', 'manager', 'staff'].includes(req.user.role)) {
    return res.status(403).json({ success: false, error: 'Staff access required' });
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user || !['admin', 'manager'].includes(req.user.role)) {
    return res.status(403).json({ success: false, error: 'Administrator access required' });
  }
  next();
}