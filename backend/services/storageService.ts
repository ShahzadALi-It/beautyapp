import fs from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db } from '../db.js';
import { productFiles } from '../schema.js';

export const productsDataRoot = path.resolve(process.cwd(), 'products_data');

export function assetUrl(storageKey: string) {
  return `/files/${storageKey.split('/').map(encodeURIComponent).join('/')}`;
}

async function saveProductBuffer(productId: string, originalName: string, mimetype: string, buffer: Buffer, size: number) {
  const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '-');
  const storageKey = `${productId}/${Date.now()}-${randomBytes(4).toString('hex')}-${safeName}`;
  const absolutePath = path.join(productsDataRoot, storageKey);
  await fs.mkdir(path.dirname(absolutePath), { recursive: true });
  await fs.writeFile(absolutePath, buffer);
  const [record] = await db.insert(productFiles).values({
    id: `file_${randomBytes(8).toString('hex')}`,
    productId,
    fileName: safeName,
    storageKey,
    mimeType: mimetype,
    sizeBytes: size,
    url: assetUrl(storageKey),
  }).returning();
  return record;
}

export async function saveProductFile(productId: string, file: Express.Multer.File) {
  return saveProductBuffer(productId, file.originalname, file.mimetype, file.buffer, file.size);
}

export async function saveProductImageBuffer(productId: string, fileName: string, mimeType: string, buffer: Buffer) {
  return saveProductBuffer(productId, fileName, mimeType, buffer, buffer.byteLength);
}

export async function deleteProductFile(id: string) {
  const [file] = await db.select().from(productFiles).where(eq(productFiles.id, id)).limit(1);
  if (!file) return;
  await fs.rm(path.join(productsDataRoot, file.storageKey), { force: true });
  await db.delete(productFiles).where(eq(productFiles.id, id));
}

export async function listProductFiles(productId: string) {
  return db.select().from(productFiles).where(eq(productFiles.productId, productId));
}