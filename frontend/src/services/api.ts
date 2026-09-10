import {
  AnalyticsSummary, Banner, BlogPost, Category, Collection, Coupon, Customer,
  HomepageSection, Order, Product, ProductReview, StoreSettings, User, UserAddress,
  UserRole,
} from '../types';
import { apirequest } from './queryClient';

type ProductQuery = {
  category?: string; subcategory?: string; department?: string; search?: string;
  sort?: string; featured?: boolean; bestseller?: boolean; newArrival?: boolean;
  minPrice?: number; maxPrice?: number; rating?: number; inStockOnly?: boolean;
  brand?: string; limit?: number;
};

const queryString = (params: Record<string, unknown> = {}) => {
  const values = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '');
  return values.length ? `?${new URLSearchParams(values.map(([key, value]) => [key, String(value)]))}` : '';
};

const list = <T>(entity: string, params?: Record<string, unknown>) =>
  apirequest<T[]>(`catalog/${entity}${queryString(params)}`);
const create = <T>(entity: string, body: unknown, successMessage: string) =>
  apirequest<T>(`catalog/${entity}`, { method: 'POST', body: JSON.stringify(body), successMessage });
const update = <T>(entity: string, id: string, body: unknown, successMessage: string) =>
  apirequest<T>(`catalog/${entity}/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body), successMessage });
const remove = (entity: string, id: string, successMessage: string) =>
  apirequest<null>(`catalog/${entity}/${encodeURIComponent(id)}`, { method: 'DELETE', successMessage });

export const api = {
  async getProducts(params?: ProductQuery) {
    return list<Product>('products', params as Record<string, unknown>);
  },
  getProductBySlugOrId: (idOrSlug: string) => apirequest<Product | null>(`catalog/products/${encodeURIComponent(idOrSlug)}`),
  saveProduct: (product: Partial<Product>) => create<Product>('products', product, 'Product saved'),
  createProduct: (product: Partial<Product>) => create<Product>('products', product, 'Product created'),
  updateProduct: (id: string, product: Partial<Product>) => update<Product>('products', id, product, 'Product updated'),
  deleteProduct: (id: string) => remove('products', id, 'Product deleted'),

  async getCategories() {
    const rows = await list<Category>('categories');
    return rows.filter((item) => item.status !== 'inactive').sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
  },
  getAllCategoriesAdmin: () => list<Category>('categories'),
  saveCategory: (category: Partial<Category>) => create<Category>('categories', category, 'Category saved'),
  createCategory: (category: Partial<Category>) => create<Category>('categories', category, 'Category created'),
  updateCategory: (id: string, category: Partial<Category>) => update<Category>('categories', id, category, 'Category updated'),
  deleteCategory: (id: string) => remove('categories', id, 'Category deleted'),

  getCollections: () => list<Collection>('collections'),
  getCollectionBySlug: async (slug: string) => (await list<Collection>('collections')).find((item) => item.slug === slug || item.id === slug) || null,
  saveCollection: (collection: Partial<Collection>) => create<Collection>('collections', collection, 'Collection saved'),
  deleteCollection: (id: string) => remove('collections', id, 'Collection deleted'),

  async getBanners() {
    return (await list<Banner>('banners')).filter((item) => item.active !== false && item.status !== 'inactive');
  },
  getAllBannersAdmin: () => list<Banner>('banners'),
  saveBanner: (banner: Partial<Banner>) => create<Banner>('banners', banner, 'Banner saved'),
  createBanner: (banner: Partial<Banner>) => create<Banner>('banners', banner, 'Banner created'),
  updateBanner: (id: string, banner: Partial<Banner>) => update<Banner>('banners', id, banner, 'Banner updated'),
  deleteBanner: (id: string) => remove('banners', id, 'Banner deleted'),

  getHomepageSections: () => list<HomepageSection>('homepageSections'),
  saveHomepageSections: (sections: HomepageSection[]) => apirequest<null>('catalog/homepageSections/bulk', { method: 'POST', body: JSON.stringify({ sections }), successMessage: 'Homepage updated' }),
  saveHomepageSection: (section: Partial<HomepageSection>) => create<HomepageSection>('homepageSections', section, 'Homepage section saved'),
  deleteHomepageSection: (id: string) => remove('homepageSections', id, 'Homepage section deleted'),

  getOrders: (params?: { customerId?: string; limit?: number; userId?: string }) => list<Order>('orders', params),
  getCustomerOrders: (userIdOrEmail?: string) => list<Order>('orders', userIdOrEmail ? { userId: userIdOrEmail } : undefined),
  getOrderById: (id: string) => apirequest<Order | null>(`catalog/orders/${encodeURIComponent(id)}`),
  createOrder: (order: Partial<Order>) => create<Order>('orders', order, 'Order placed successfully'),
  updateOrder: (id: string, updates: Partial<Order>) => update<Order>('orders', id, updates, 'Order updated'),
  updateOrderStatus: (id: string, status: Order['status'], note?: string, trackingNumber?: string, carrier?: string) =>
    update<Order>('orders', id, { status, note, trackingNumber, carrier }, 'Order status updated'),

  getCoupons: () => list<Coupon>('coupons'),
  async validateCoupon(code: string, subtotal: number) {
    const coupon = (await list<Coupon>('coupons')).find((item) => item.code?.toLowerCase() === code.toLowerCase() && item.isActive !== false && item.status !== 'inactive');
    if (!coupon) return { valid: false, error: 'Coupon code not found' };
    const discountAmount = coupon.discountType === 'percentage' ? subtotal * (coupon.discountValue / 100) : coupon.discountValue;
    return { valid: true, coupon, discountAmount };
  },
  createCoupon: (coupon: Partial<Coupon>) => create<Coupon>('coupons', coupon, 'Coupon created'),
  saveCoupon: (coupon: Partial<Coupon>) => create<Coupon>('coupons', coupon, 'Coupon saved'),
  updateCoupon: (id: string, coupon: Partial<Coupon>) => update<Coupon>('coupons', id, coupon, 'Coupon updated'),
  deleteCoupon: (id: string) => remove('coupons', id, 'Coupon deleted'),

  getProductReviews: (productId: string) => list<ProductReview>('reviews', { productId }),
  getAllReviewsAdmin: () => list<ProductReview>('reviews'),
  addReview: (review: Partial<ProductReview>) => create<ProductReview>('reviews', review, 'Review submitted'),
  updateReviewStatus: (id: string, status: ProductReview['status'], featured?: boolean) => update('reviews', id, { status, featured }, 'Review updated'),
  deleteReview: (id: string) => remove('reviews', id, 'Review deleted'),

  getCustomers: () => list<Customer>('customers'),
  getCustomerById: (id: string) => apirequest<Customer | null>(`catalog/customers/${encodeURIComponent(id)}`),
  addCustomerNote: (customerId: string, note: string, authorName?: string) => update('customers', customerId, { note, authorName }, 'Note added'),
  updateCustomerSegments: (customerId: string, segments: string[]) => update('customers', customerId, { segments }, 'Segments updated'),

  async getBlogPosts() {
    return (await list<BlogPost>('blogPosts')).filter((post) => post.status === 'published' || post.published !== false);
  },
  getAllBlogPostsAdmin: () => list<BlogPost>('blogPosts'),
  getBlogPostBySlug: async (slug: string) => (await list<BlogPost>('blogPosts')).find((post) => post.slug === slug || post.id === slug) || null,
  saveBlogPost: (post: Partial<BlogPost>) => create<BlogPost>('blogPosts', post, 'Article saved'),
  createBlogPost: (post: Partial<BlogPost>) => create<BlogPost>('blogPosts', post, 'Article created'),
  updateBlogPost: (id: string, post: Partial<BlogPost>) => update<BlogPost>('blogPosts', id, post, 'Article updated'),
  deleteBlogPost: (id: string) => remove('blogPosts', id, 'Article deleted'),

  getSettings: () => apirequest<StoreSettings>('catalog/settings'),
  getStoreSettings: () => apirequest<StoreSettings>('catalog/settings'),
  saveSettings: (settings: Partial<StoreSettings>) => apirequest<StoreSettings>('catalog/settings', { method: 'POST', body: JSON.stringify(settings), successMessage: 'Settings saved' }),
  updateStoreSettings: (settings: Partial<StoreSettings>) => apirequest<StoreSettings>('catalog/settings', { method: 'POST', body: JSON.stringify(settings), successMessage: 'Settings saved' }),

  getUsers: () => apirequest<User[]>('admin/users'),
  saveUser: (user: Partial<User>) => create<User>('users', user, 'User saved'),
  updateUser: (id: string, user: Partial<User>) => update<User>('users', id, user, 'User updated'),
  updateUserRole: (userId: string, role: UserRole) => apirequest<User>(`admin/users/${userId}/role`, { method: 'PATCH', body: JSON.stringify({ role }), successMessage: 'User role updated' }),
  deleteUser: (id: string) => remove('users', id, 'User deleted'),
  getAddresses: (userId?: string) => list<UserAddress>('addresses', userId ? { userId } : undefined),
  saveAddress: (address: Partial<UserAddress>) => create<UserAddress>('addresses', address, 'Address saved'),
  adjustInventory: (productId: string, changeAmount: number, reason: unknown, performedBy?: string) =>
    update<Product>('products', productId, { stockQuantity: changeAmount, inventoryReason: reason, performedBy }, 'Inventory updated'),
  getInventoryLogs: () => list('inventoryLogs'),
  getAnalytics: () => apirequest<AnalyticsSummary>('admin/analytics'),

  login: (email: string, password: string) => apirequest<User>('auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (email: string, password: string, firstName?: string, lastName?: string) =>
    apirequest<User>('auth/register', { method: 'POST', body: JSON.stringify({ email, password, firstName, lastName }) }),
  getCurrentUser: () => apirequest<User | null>('auth/me', { suppressToast: true }),
  logout: () => apirequest<null>('auth/logout', { method: 'POST', suppressToast: true }),
  updateProfile: (updates: Partial<User>) => apirequest<User>('auth/profile', { method: 'PATCH', body: JSON.stringify(updates), successMessage: 'Profile updated' }),
  getPaymentConfig: () => apirequest<{ publishableKey: string }>('payment-config', { suppressToast: true }),
  createStripePaymentIntent: (
    items: Array<{ productId: string; variantId?: string; quantity: number }>,
    couponCode?: string,
    shippingMethod?: string,
    currency = 'usd',
  ) => apirequest<{
    clientSecret: string;
    paymentIntentId: string;
    amount: number;
    currency: string;
    totals: { items: any[]; subtotal: number; discountAmount: number; shippingAmount: number; taxAmount: number; totalAmount: number; couponCode?: string };
  }>('create-payment-intent', { method: 'POST', body: JSON.stringify({ items, couponCode, shippingMethod, currency }) }),
  sendOrderEmail: (body: unknown) => apirequest('send-order-email', { method: 'POST', body: JSON.stringify(body), suppressToast: true }),
};