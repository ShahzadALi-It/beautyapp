import { eq } from 'drizzle-orm';
import { db, pool } from './db.js';
import { products } from './schema.js';
import { assetUrl, saveProductImageBuffer } from './services/storageService.js';

async function syncProductImages() {
  const rows = await db.select().from(products);
  let synced = 0;
  for (const row of rows) {
    const data = { ...(row.data as Record<string, unknown>) };
    const images = Array.isArray(data.images) ? data.images.map(String) : [];
    const localImages: string[] = [];
    for (let index = 0; index < images.length; index += 1) {
      const image = images[index];
      if (image.startsWith('/files/')) {
        localImages.push(image);
        continue;
      }
      if (!/^https?:\/\//i.test(image)) continue;
      const response = await fetch(image);
      if (!response.ok) {
        console.warn(`Skipped ${row.id} image ${index}: HTTP ${response.status}`);
        continue;
      }
      const mimeType = response.headers.get('content-type')?.split(';')[0] || 'image/jpeg';
      const file = await saveProductImageBuffer(row.id, `seed-${index}.jpg`, mimeType, Buffer.from(await response.arrayBuffer()));
      localImages.push(assetUrl(file.storageKey));
      synced += 1;
    }
    if (localImages.length) {
      await db.update(products).set({ data: { ...data, images: localImages }, updatedAt: new Date() }).where(eq(products.id, row.id));
    }
  }
  console.log(`Synced ${synced} product images into products_data.`);
}

syncProductImages().catch((error) => {
  console.error('Product image sync failed:', error);
  process.exitCode = 1;
}).finally(() => pool.end());