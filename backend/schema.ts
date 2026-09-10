import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

type JsonRecord = Record<string, unknown>;

const entityColumns = {
  id: text('id').primaryKey(),
  data: jsonb('data').$type<JsonRecord>().notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
};

export const users = pgTable('users', {
  ...entityColumns,
  email: text('email').notNull(),
  passwordHash: text('password_hash'),
  authProviderId: text('auth_provider_id'),
  firstName: text('first_name').notNull().default(''),
  lastName: text('last_name').notNull().default(''),
  role: text('role').notNull().default('customer'),
  status: text('status').notNull().default('active'),
  stripeCustomerId: text('stripe_customer_id'),
}, (table) => ({
  emailIdx: uniqueIndex('users_email_idx').on(table.email),
  authProviderIdx: uniqueIndex('users_auth_provider_idx').on(table.authProviderId),
  roleIdx: index('users_role_idx').on(table.role),
}));

export const products = pgTable('products', {
  ...entityColumns,
  name: text('name').notNull(),
  slug: text('slug').notNull(),
  sku: text('sku').notNull(),
  categoryId: text('category_id'),
  priceCents: integer('price_cents').notNull().default(0),
  stockQuantity: integer('stock_quantity').notNull().default(0),
  status: text('status').notNull().default('active'),
}, (table) => ({
  slugIdx: uniqueIndex('products_slug_idx').on(table.slug),
  skuIdx: uniqueIndex('products_sku_idx').on(table.sku),
  categoryIdx: index('products_category_idx').on(table.categoryId),
}));

export const categories = pgTable('categories', { ...entityColumns });
export const collections = pgTable('collections', { ...entityColumns });
export const banners = pgTable('banners', { ...entityColumns });
export const homepageSections = pgTable('homepage_sections', { ...entityColumns });
export const coupons = pgTable('coupons', { ...entityColumns });
export const reviews = pgTable('reviews', { ...entityColumns });
export const blogPosts = pgTable('blog_posts', { ...entityColumns });
export const addresses = pgTable('addresses', { ...entityColumns });
export const inventoryLogs = pgTable('inventory_logs', { ...entityColumns });

export const orders = pgTable('orders', {
  ...entityColumns,
  orderNumber: text('order_number').notNull(),
  userId: text('user_id'),
  customerEmail: text('customer_email').notNull(),
  totalAmountCents: integer('total_amount_cents').notNull().default(0),
  status: text('status').notNull().default('pending'),
  fulfillmentStatus: text('fulfillment_status').notNull().default('unfulfilled'),
}, (table) => ({
  orderNumberIdx: uniqueIndex('orders_order_number_idx').on(table.orderNumber),
  userIdx: index('orders_user_idx').on(table.userId),
}));

export const storeSettings = pgTable('store_settings', {
  ...entityColumns,
  data: jsonb('data').$type<JsonRecord>().notNull().default({}),
});

export const productFiles = pgTable('product_files', {
  id: text('id').primaryKey(),
  productId: text('product_id').notNull(),
  fileName: text('file_name').notNull(),
  storageKey: text('storage_key').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  url: text('url').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  productIdx: index('product_files_product_idx').on(table.productId),
  storageKeyIdx: uniqueIndex('product_files_storage_key_idx').on(table.storageKey),
}));

export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  tokenHash: text('token_hash').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  tokenIdx: uniqueIndex('sessions_token_idx').on(table.tokenHash),
  userIdx: index('sessions_user_idx').on(table.userId),
}));

export const auditLogs = pgTable('audit_logs', {
  id: text('id').primaryKey(),
  action: text('action').notNull(),
  actor: text('actor').notNull(),
  description: text('description').notNull(),
  status: text('status').notNull(),
  metadata: jsonb('metadata').$type<JsonRecord>().notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const entityTables = {
  categories,
  collections,
  banners,
  homepageSections,
  coupons,
  reviews,
  blogPosts,
  addresses,
  inventoryLogs,
  orders,
} as const;

export type EntityName = keyof typeof entityTables | 'products' | 'settings' | 'users';