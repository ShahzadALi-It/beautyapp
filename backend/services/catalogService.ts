import { and, asc, count, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { db } from '../db.js';
import {
  banners, blogPosts, categories, collections, coupons, homepageSections,
  addresses, inventoryLogs, orders, products, reviews, storeSettings, users,
  type EntityName,
} from '../schema.js';

const tableMap = {
  categories, collections, banners, homepageSections, coupons, reviews,
  blogPosts, inventoryLogs, orders, addresses,
} as const;

type EntityTable = keyof typeof tableMap;

const now = () => new Date();
const idFor = (prefix: string) => `${prefix}_${randomUUID()}`;

function withId<T extends { data: unknown; id: string }>(row: T): T['data'] & { id: string } {
  return { ...(row.data as Record<string, unknown>), id: row.id } as T['data'] & { id: string };
}

function productFromRow(row: typeof products.$inferSelect) {
  return {
    ...(row.data as Record<string, unknown>),
    id: row.id,
    name: row.name,
    slug: row.slug,
    sku: row.sku,
    categoryId: row.categoryId || undefined,
    price: row.priceCents / 100,
    stockQuantity: row.stockQuantity,
    status: row.status,
  };
}

export async function listProducts(query: Record<string, string | undefined>) {
  const conditions = [];
  if (query.category && query.category !== 'all') {
    conditions.push(or(eq(products.categoryId, query.category), ilike(products.name, `%${query.category}%`)));
  }
  if (query.search) {
    conditions.push(or(
      ilike(products.name, `%${query.search}%`),
      ilike(products.sku, `%${query.search}%`),
      ilike(products.name, `%${query.search}%`),
    ));
  }
  if (query.status) conditions.push(eq(products.status, query.status));
  const rows = await db.select().from(products)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(query.sort === 'price-low' ? asc(products.priceCents) : desc(products.createdAt))
    .limit(Math.min(Number(query.limit) || 500, 500));
  return rows.map(productFromRow);
}

export async function getProduct(idOrSlug: string) {
  const rows = await db.select().from(products)
    .where(or(eq(products.id, idOrSlug), eq(products.slug, idOrSlug), eq(products.sku, idOrSlug)))
    .limit(1);
  return rows[0] ? productFromRow(rows[0]) : null;
}

export async function upsertProduct(input: Record<string, unknown>) {
  const id = String(input.id || idFor('prod'));
  const existing = await db.select().from(products).where(eq(products.id, id)).limit(1);
  const createdAt = existing[0]?.createdAt || now();
  const data = { ...input, id, createdAt: (input.createdAt as string) || createdAt.toISOString(), updatedAt: now().toISOString() };
  const values = {
    id,
    name: String(input.name || 'Untitled product'),
    slug: String(input.slug || String(input.name || id).toLowerCase().replace(/[^a-z0-9]+/g, '-')),
    sku: String(input.sku || id.toUpperCase()),
    categoryId: input.categoryId ? String(input.categoryId) : null,
    priceCents: Math.round(Number(input.price || 0) * 100),
    stockQuantity: Number(input.stockQuantity || 0),
    status: String(input.status || 'active'),
    data,
    createdAt,
    updatedAt: now(),
  };
  const [row] = await db.insert(products).values(values).onConflictDoUpdate({
    target: products.id,
    set: { ...values, createdAt: undefined },
  }).returning();
  return productFromRow(row);
}

export async function deleteProduct(id: string) {
  await db.delete(products).where(eq(products.id, id));
}

export async function listEntity(entity: EntityTable) {
  const rows = await db.select().from(tableMap[entity]).orderBy(asc(tableMap[entity].createdAt));
  return rows.map(withId);
}

export async function getEntity(entity: EntityTable, id: string) {
  const rows = await db.select().from(tableMap[entity]).where(eq(tableMap[entity].id, id)).limit(1);
  return rows[0] ? withId(rows[0]) : null;
}

export async function upsertEntity(entity: EntityTable, input: Record<string, unknown>) {
  const id = String(input.id || idFor(entity.slice(0, -1)));
  const existing = await getEntity(entity, id);
  const timestamp = now();
  const data = { ...input, id, createdAt: (input.createdAt as string) || (existing as any)?.createdAt || timestamp.toISOString(), updatedAt: timestamp.toISOString() };
  const table = tableMap[entity] as any;
  const values = { id, data, createdAt: existing ? new Date(String((existing as any).createdAt)) : timestamp, updatedAt: timestamp };
  const [row] = await db.insert(table).values(values).onConflictDoUpdate({
    target: table.id,
    set: { data, updatedAt: timestamp },
  }).returning();
  return withId(row);
}

export async function deleteEntity(entity: EntityTable, id: string) {
  await db.delete(tableMap[entity]).where(eq(tableMap[entity].id, id));
}

export async function getSettings() {
  const [row] = await db.select().from(storeSettings).where(eq(storeSettings.id, 'store')).limit(1);
  return row ? { ...(row.data as Record<string, unknown>), id: row.id } : {};
}

export async function saveSettings(input: Record<string, unknown>) {
  const current = await getSettings();
  const data = { ...current, ...input, id: 'store', updatedAt: now().toISOString() };
  const [row] = await db.insert(storeSettings).values({
    id: 'store', data, createdAt: now(), updatedAt: now(),
  }).onConflictDoUpdate({ target: storeSettings.id, set: { data, updatedAt: now() } }).returning();
  return { ...(row.data as Record<string, unknown>), id: row.id };
}

export async function getAnalytics() {
  const [orderStats] = await db.select({ count: count(orders.id) }).from(orders);
  const [productStats] = await db.select({ count: count(products.id) }).from(products);
  const [customerStats] = await db.select({ count: count(users.id) }).from(users).where(eq(users.role, 'customer'));
  const orderRows = await db.select({ total: orders.totalAmountCents }).from(orders);
  const totalRevenue = orderRows.reduce((sum, row) => sum + row.total, 0) / 100;
  return {
    totalRevenue,
    totalOrders: Number(orderStats?.count || 0),
    averageOrderValue: orderRows.length ? totalRevenue / orderRows.length : 0,
    pendingOrdersCount: Number((await db.select({ count: count(orders.id) }).from(orders).where(sql`${orders.status} IN ('pending', 'processing')`))[0]?.count || 0),
    totalCustomers: Number(customerStats?.count || 0),
    totalProducts: Number(productStats?.count || 0),
  };
}

export async function seedEntity(entity: EntityTable, records: Record<string, unknown>[]) {
  for (const record of records) await upsertEntity(entity, record);
}

export async function seedProducts(records: Record<string, unknown>[]) {
  for (const record of records) await upsertProduct(record);
}

export async function createOrder(input: Record<string, unknown>) {
  const id = String(input.id || idFor('ord'));
  const orderNumber = String(input.orderNumber || Math.floor(100000 + Math.random() * 900000));
  const customerEmail = String(input.customerEmail || input.email || '');
  const totalAmount = Number(input.totalAmount || input.grandTotal || 0);
  if (!customerEmail || !Array.isArray(input.items) || input.items.length === 0) throw new Error('A customer email and at least one item are required');
  const paymentIntentId = input.stripePaymentIntentId || input.paymentIntentId;
  if (!paymentIntentId || typeof paymentIntentId !== 'string') throw new Error('A confirmed payment is required');
  const [row] = await db.insert(orders).values({
    id,
    orderNumber,
    userId: input.userId || input.customerId ? String(input.userId || input.customerId) : null,
    customerEmail,
    totalAmountCents: Math.round(totalAmount * 100),
    status: 'paid',
    fulfillmentStatus: String(input.fulfillmentStatus || 'unfulfilled'),
    data: { ...input, id, orderNumber, customerEmail, stripePaymentIntentId: paymentIntentId },
  }).returning();
  return withId(row);
}

export async function calculateOrderTotals(input: {
  items: Array<{ productId?: string; variantId?: string; quantity?: number }>;
  couponCode?: string;
  shippingMethod?: string;
}) {
  if (!Array.isArray(input.items) || input.items.length === 0) throw new Error('Your cart is empty');
  const settings = await getSettings() as Record<string, any>;
  const normalizedItems = [];
  let subtotal = 0;

  for (const item of input.items) {
    const product = await getProduct(String(item.productId || '')) as Record<string, any> | null;
    const quantity = Math.floor(Number(item.quantity));
    if (!product || !Number.isInteger(quantity) || quantity < 1) throw new Error('One or more cart items are invalid');
    if (quantity > product.stockQuantity) throw new Error(`${product.name} does not have enough stock`);

    const variant = Array.isArray(product.variants)
      ? product.variants.find((candidate: any) => candidate.id === item.variantId)
      : undefined;
    const unitPrice = Number(variant?.salePrice ?? variant?.price ?? product.salePrice ?? product.price ?? 0);
    if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new Error(`Invalid price for ${product.name}`);
    const totalPrice = Number((unitPrice * quantity).toFixed(2));
    subtotal += totalPrice;
    normalizedItems.push({
      productId: product.id,
      productName: product.name,
      productImage: product.images?.[0],
      sku: variant?.sku || product.sku,
      variantId: variant?.id,
      variantName: variant?.name,
      quantity,
      unitPrice,
      totalPrice,
    });
  }

  let coupon: any = null;
  let discountAmount = 0;
  if (input.couponCode) {
    const coupons = await listEntity('coupons');
    coupon = coupons.find((candidate: any) =>
      candidate.code?.toLowerCase() === input.couponCode!.trim().toLowerCase()
      && candidate.isActive !== false
      && candidate.status !== 'inactive',
    );
    if (!coupon) throw new Error('Coupon code is no longer valid');
    discountAmount = coupon.discountType === 'percentage'
      ? subtotal * (Number(coupon.discountValue || 0) / 100)
      : Number(coupon.discountValue || 0);
    discountAmount = Math.min(subtotal, Math.max(0, Number(discountAmount.toFixed(2))));
  }

  const freeShippingThreshold = Number(settings.freeShippingThreshold || 50);
  const standardShippingFee = Number(settings.standardShippingFee || 8);
  const shippingAmount = input.shippingMethod === 'express'
    ? 14.99
    : subtotal >= freeShippingThreshold ? 0 : standardShippingFee;
  const taxRatePercentage = Number(settings.taxRatePercentage || 7.5);
  const taxAmount = Number(((Math.max(0, subtotal - discountAmount) * taxRatePercentage) / 100).toFixed(2));
  const totalAmount = Number((Math.max(0, subtotal - discountAmount) + shippingAmount + taxAmount).toFixed(2));
  return {
    items: normalizedItems,
    subtotal: Number(subtotal.toFixed(2)),
    discountAmount,
    shippingAmount,
    taxAmount,
    totalAmount,
    couponCode: coupon?.code,
  };
}

export async function updateOrder(id: string, updates: Record<string, unknown>) {
  const current = await getEntity('orders', id);
  if (!current) return null;
  const data = { ...(current as Record<string, unknown>), ...updates, id, updatedAt: now().toISOString() };
  const [row] = await db.update(orders).set({
    data,
    status: updates.status ? String(updates.status) : undefined,
    fulfillmentStatus: updates.fulfillmentStatus ? String(updates.fulfillmentStatus) : undefined,
    updatedAt: now(),
  }).where(eq(orders.id, id)).returning();
  return withId(row);
}

export function isEntityName(value: string): value is EntityName {
  return value in tableMap || value === 'products' || value === 'settings' || value === 'users';
}