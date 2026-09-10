import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { and, eq, gt } from 'drizzle-orm';
import { db } from '../db.js';
import { sessions, users } from '../schema.js';

const scrypt = promisify(scryptCallback);
const SESSION_TTL_DAYS = 7;

type UserInput = Record<string, unknown>;

function publicUser(row: typeof users.$inferSelect) {
  const data = { ...(row.data as Record<string, unknown>) };
  delete data.password;
  delete data.passwordHash;
  return {
    ...data,
    id: row.id,
    email: row.email,
    firstName: row.firstName,
    lastName: row.lastName,
    role: row.role,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function hashPassword(password: string) {
  if (!password || password.length < 8) throw new Error('Password must be at least 8 characters');
  const salt = randomBytes(16).toString('hex');
  const derived = await scrypt(password, salt, 64) as Buffer;
  return `${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const derived = await scrypt(password, salt, 64) as Buffer;
  const expected = Buffer.from(hash, 'hex');
  return expected.length === derived.length && timingSafeEqual(expected, derived);
}

export async function createUser(input: UserInput) {
  const email = String(input.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) throw new Error('A valid email is required');
  const password = String(input.password || '');
  const passwordHash = await hashPassword(password);
  const id = String(input.id || `user_${randomBytes(8).toString('hex')}`);
  const now = new Date();
  const data = { ...input, id, email, createdAt: now.toISOString(), updatedAt: now.toISOString() };
  delete (data as any).password;
  const [row] = await db.insert(users).values({
    id,
    email,
    passwordHash,
    firstName: String(input.firstName || email.split('@')[0]),
    lastName: String(input.lastName || 'Member'),
    role: String(input.role || 'customer'),
    status: String(input.status || 'active'),
    data,
    createdAt: now,
    updatedAt: now,
  }).returning();
  return publicUser(row);
}

export async function findUserByEmail(email: string) {
  const [row] = await db.select().from(users).where(eq(users.email, email.trim().toLowerCase())).limit(1);
  return row || null;
}

export async function getUserById(id: string) {
  const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return row || null;
}

export async function authenticate(email: string, password: string) {
  const row = await findUserByEmail(email);
  if (!row || row.status !== 'active' || !row.passwordHash || !(await verifyPassword(password, row.passwordHash))) return null;
  return publicUser(row);
}

export async function findUserByAuthProviderId(authProviderId: string) {
  const [row] = await db.select().from(users).where(eq(users.authProviderId, authProviderId)).limit(1);
  return row || null;
}

export async function syncClerkUser(input: {
  id: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
}) {
  const providerId = input.id.trim();
  const email = input.email.trim().toLowerCase();
  if (!providerId || !email) throw new Error('Clerk user is missing an id or email address');

  const existingByProvider = await findUserByAuthProviderId(providerId);
  if (existingByProvider) {
    const [row] = await db.update(users).set({
      email,
      firstName: input.firstName || existingByProvider.firstName,
      lastName: input.lastName || existingByProvider.lastName,
      updatedAt: new Date(),
    }).where(eq(users.id, existingByProvider.id)).returning();
    return publicUser(row);
  }

  // Match existing password accounts by email so staff roles and order history
  // survive the first Google/Clerk sign-in.
  const existingByEmail = await findUserByEmail(email);
  if (existingByEmail) {
    const [row] = await db.update(users).set({
      authProviderId: providerId,
      firstName: input.firstName || existingByEmail.firstName,
      lastName: input.lastName || existingByEmail.lastName,
      updatedAt: new Date(),
    }).where(eq(users.id, existingByEmail.id)).returning();
    return publicUser(row);
  }

  const now = new Date();
  const id = `user_${randomBytes(8).toString('hex')}`;
  const [row] = await db.insert(users).values({
    id,
    email,
    passwordHash: null,
    authProviderId: providerId,
    firstName: input.firstName || email.split('@')[0],
    lastName: input.lastName || 'Member',
    role: 'customer',
    status: 'active',
    data: { id, email, createdAt: now.toISOString(), updatedAt: now.toISOString() },
    createdAt: now,
    updatedAt: now,
  }).returning();
  return publicUser(row);
}

export async function createSession(userId: string) {
  const rawToken = randomBytes(32).toString('base64url');
  const tokenHash = createHash('sha256').update(rawToken).digest('hex');
  await db.insert(sessions).values({
    id: `session_${randomBytes(8).toString('hex')}`,
    userId,
    tokenHash,
    expiresAt: new Date(Date.now() + SESSION_TTL_DAYS * 86_400_000),
  });
  return rawToken;
}

export async function userFromSession(rawToken: string | undefined) {
  if (!rawToken) return null;
  const tokenHash = createHash('sha256').update(rawToken).digest('hex');
  const [session] = await db.select().from(sessions).where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date()))).limit(1);
  if (!session) return null;
  const row = await getUserById(session.userId);
  return row ? publicUser(row) : null;
}

export async function deleteSession(rawToken: string | undefined) {
  if (!rawToken) return;
  const tokenHash = createHash('sha256').update(rawToken).digest('hex');
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

export function userFromRow(row: typeof users.$inferSelect) {
  return publicUser(row);
}