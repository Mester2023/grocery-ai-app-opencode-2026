import { integer, text, sqliteTable } from 'drizzle-orm/sqlite-core';

export const categories = sqliteTable('categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  icon: text('icon').notNull(),
});

export const products = sqliteTable('products', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  categoryId: integer('categoryId').notNull().references(() => categories.id),
  name: text('name').notNull(),
  brand: text('brand').notNull(),
  description: text('description'),
  dietaryType: text('dietaryType').notNull(),
  isOrganic: integer('isOrganic').notNull().default(0),
  imageUrl: text('imageUrl'),
  isActive: integer('isActive').notNull().default(1),
});

export const productVariants = sqliteTable('productVariants', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  productId: integer('productId').notNull().references(() => products.id),
  packSize: text('packSize').notNull(),
  sku: text('sku').notNull().unique(),
  mrpInr: integer('mrpInr').notNull(),
  sellingPriceInr: integer('sellingPriceInr').notNull(),
  stockQuantity: integer('stockQuantity').notNull().default(0),
});

export const coupons = sqliteTable('coupons', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  code: text('code').notNull().unique(),
  discountType: text('discountType').notNull(),
  discountValue: integer('discountValue').notNull(),
  minOrderInr: integer('minOrderInr').notNull(),
  maxDiscountInr: integer('maxDiscountInr').notNull(),
  isActive: integer('isActive').notNull().default(1),
});

export const orders = sqliteTable('orders', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  orderNumber: text('orderNumber').notNull().unique(),
  customerName: text('customerName').notNull(),
  customerPhone: text('customerPhone').notNull(),
  customerEmail: text('customerEmail').notNull(),
  addressLine: text('addressLine').notNull(),
  locality: text('locality').notNull(),
  pincode: text('pincode').notNull(),
  deliverySlot: text('deliverySlot').notNull(),
  subtotalInr: integer('subtotalInr').notNull(),
  discountInr: integer('discountInr').notNull().default(0),
  deliveryFeeInr: integer('deliveryFeeInr').notNull().default(0),
  totalInr: integer('totalInr').notNull(),
  couponCode: text('couponCode'),
  status: text('status').notNull(),
  createdAt: text('createdAt').notNull(),
});

export const orderItems = sqliteTable('orderItems', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  orderId: integer('orderId').notNull().references(() => orders.id),
  variantId: integer('variantId').notNull().references(() => productVariants.id),
  productNameSnapshot: text('productNameSnapshot').notNull(),
  packSizeSnapshot: text('packSizeSnapshot').notNull(),
  quantity: integer('quantity').notNull(),
  unitPriceInr: integer('unitPriceInr').notNull(),
});

// Exported TypeScript types (Drizzle inferred select/insert models)
export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;

export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;

export type ProductVariant = typeof productVariants.$inferSelect;
export type NewProductVariant = typeof productVariants.$inferInsert;

export type Coupon = typeof coupons.$inferSelect;
export type NewCoupon = typeof coupons.$inferInsert;

export type Order = typeof orders.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;

export type OrderItem = typeof orderItems.$inferSelect;
export type NewOrderItem = typeof orderItems.$inferInsert;

// Domain unions for constrained text columns
export type DietaryType = 'VEG' | 'NON_VEG';
export type DiscountType = 'FLAT' | 'PERCENT';
export type OrderStatus = 'Confirmed' | 'Packed' | 'Out for Delivery' | 'Delivered';
