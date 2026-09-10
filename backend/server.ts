import 'dotenv/config';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachUser } from './middleware/auth.js';
import { clerkMiddleware } from '@clerk/express';
import { publishableKeyFromHost } from '@clerk/shared/keys';
import { CLERK_PROXY_PATH, clerkProxyMiddleware, getClerkProxyHost } from './middlewares/clerkProxyMiddleware.js';
import adminRoutes from './routes/admin.routes.js';
import authRoutes from './routes/auth.routes.js';
import catalogRoutes from './routes/catalog.routes.js';
import emailRoutes from './routes/email.routes.js';
import filesRoutes from './routes/files.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import { checkDatabase, pool } from './db.js';
import { productsDataRoot } from './services/storageService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT || 5000);
const frontendOrigin = process.env.FRONTEND_URL || `http://localhost:${port}`;
const distPath = path.resolve(__dirname, '../dist');

app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }));
app.use(CLERK_PROXY_PATH, clerkProxyMiddleware());
app.use(cors({ origin: frontendOrigin, credentials: true }));
app.use(cookieParser());
app.use(clerkMiddleware((req) => ({
  publishableKey: publishableKeyFromHost(
    getClerkProxyHost(req) ?? '',
    process.env.CLERK_PUBLISHABLE_KEY,
  ),
})));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(attachUser);

app.get('/api/health', async (_req, res, next) => {
  try { await checkDatabase(); res.json({ success: true, data: { status: 'ok', service: 'purelis-api' } }); } catch (error) { next(error); }
});

app.use('/api/auth', authRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/files', filesRoutes);
app.use('/api', paymentRoutes);
app.use('/api', emailRoutes);
app.use('/files', express.static(productsDataRoot, { fallthrough: false, maxAge: '1d' }));

app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[api]', error);
  const status = Number(error?.statusCode || error?.status || 500);
  res.status(status).json({ success: false, error: status >= 500 ? 'Internal server error' : error.message || 'Request failed' });
});

app.use(express.static(distPath));
app.get('*', (_req, res) => res.sendFile(path.join(distPath, 'index.html')));

const server = app.listen(port, '0.0.0.0', () => console.log(`PURELIS API listening on port ${port}`));
const shutdown = async () => { server.close(); await pool.end(); };
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);