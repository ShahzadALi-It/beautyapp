import { seedData } from '../frontend/src/services/mockDb.js';
import { pool, db } from './db.js';
import { users } from './schema.js';
import { createUser, findUserByEmail } from './services/authService.js';
import {
  createOrder, saveSettings, seedEntity, seedProducts,
} from './services/catalogService.js';

async function seed() {
  const [existing] = await db.select({ id: users.id }).from(users).limit(1);
  if (existing) {
    console.log('Database already contains users; skipping demo seed.');
    return;
  }

  await seedProducts(seedData.products as unknown as Record<string, unknown>[]);
  await seedEntity('categories', seedData.categories as unknown as Record<string, unknown>[]);
  await seedEntity('collections', seedData.collections as unknown as Record<string, unknown>[]);
  await seedEntity('banners', seedData.banners as unknown as Record<string, unknown>[]);
  await seedEntity('homepageSections', seedData.homepageSections as unknown as Record<string, unknown>[]);
  for (const order of seedData.orders as unknown as Record<string, unknown>[]) await createOrder(order);
  await seedEntity('coupons', seedData.coupons as unknown as Record<string, unknown>[]);
  await seedEntity('reviews', seedData.reviews as unknown as Record<string, unknown>[]);
  await seedEntity('blogPosts', seedData.blogPosts as unknown as Record<string, unknown>[]);
  await saveSettings(seedData.settings as unknown as Record<string, unknown>);

  for (const record of seedData.users as any[]) {
    if (!(await findUserByEmail(record.email))) {
      await createUser(record);
    }
  }

  await seedEntity('addresses', seedData.addresses as unknown as Record<string, unknown>[]);
  console.log('PURELIS demo catalog seeded into PostgreSQL.');
}

seed().catch((error) => {
  console.error('Database seed failed:', error);
  process.exitCode = 1;
}).finally(() => pool.end());