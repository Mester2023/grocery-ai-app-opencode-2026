import { eq, inArray } from 'drizzle-orm';
import * as schema from '../db/schema';
import { db } from '../db';
import { validateCoupon } from './coupon.service';
import { computeOrderTotals } from './pricing.service';

export class StockShortageError extends Error {
  readonly variantId: number;
  readonly requested: number;
  readonly available: number;

  constructor(variantId: number, requested: number, available: number) {
    super(`Insufficient stock for variant ${variantId}`);
    this.variantId = variantId;
    this.requested = requested;
    this.available = available;
  }
}

export class InvalidOrderError extends Error {}

export class InvalidCouponError extends Error {}

export class OrderNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OrderNotFoundError';
  }
}

export interface OrderItemInput {
  variantId: number;
  quantity: number;
}

export interface CreateOrderInput {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  addressLine: string;
  locality: string;
  pincode: string;
  deliverySlot: string;
  items: OrderItemInput[];
  couponCode?: string | null;
}

export interface OrderItemOutput {
  id: number;
  orderId: number;
  variantId: number;
  productNameSnapshot: string;
  packSizeSnapshot: string;
  quantity: number;
  unitPriceInr: number;
}

export interface OrderWithItems {
  id: number;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  addressLine: string;
  locality: string;
  pincode: string;
  deliverySlot: string;
  subtotalInr: number;
  discountInr: number;
  deliveryFeeInr: number;
  totalInr: number;
  couponCode: string | null;
  status: string;
  createdAt: string;
  items: OrderItemOutput[];
}

interface VariantInfo {
  id: number;
  productId: number;
  packSize: string;
  sellingPriceInr: number;
  productName: string;
}

export async function createOrder(input: CreateOrderInput): Promise<OrderWithItems> {
  if (!input.items || input.items.length === 0) {
    throw new InvalidOrderError('Order must contain at least one item');
  }

  // Distinct variant ids in the order
  const variantIds = [...new Set(input.items.map((i) => i.variantId))];

  // Load the requested variants (with product names) for subtotal computation
  const rows = await db
    .select({ variant: schema.productVariants, product: schema.products })
    .from(schema.productVariants)
    .innerJoin(schema.products, eq(schema.productVariants.productId, schema.products.id))
    .where(inArray(schema.productVariants.id, variantIds));

  const variantInfo = new Map<number, VariantInfo>();
  for (const row of rows) {
    variantInfo.set(row.variant.id, {
      id: row.variant.id,
      productId: row.variant.productId,
      packSize: row.variant.packSize,
      sellingPriceInr: row.variant.sellingPriceInr,
      productName: row.product.name,
    });
  }

  for (const item of input.items) {
    if (!variantInfo.has(item.variantId)) {
      throw new InvalidOrderError(`Unknown variantId: ${item.variantId}`);
    }
  }

  // Subtotal from variant selling prices
  let subtotalInr = 0;
  for (const item of input.items) {
    const v = variantInfo.get(item.variantId)!;
    subtotalInr += v.sellingPriceInr * item.quantity;
  }

  // Coupon validation (server-side)
  let discountInr = 0;
  if (input.couponCode) {
    const result = await validateCoupon(input.couponCode, subtotalInr);
    if (!result.valid || result.discountInr === undefined) {
      throw new InvalidCouponError(result.error ?? 'Invalid coupon');
    }
    discountInr = result.discountInr;
  }

  const totals = computeOrderTotals(subtotalInr, discountInr);

  // Generate a unique order number (e.g., BB-2026-1042)
  const orderNumber = await generateOrderNumber();

  // Atomic transaction: check stock, decrement stock, insert order + items
  await db.transaction(async (tx) => {
    // Check stock for each distinct variant
    const newStock = new Map<number, number>();
    for (const variantId of variantIds) {
      const [variant] = await tx
        .select()
        .from(schema.productVariants)
        .where(eq(schema.productVariants.id, variantId));
      if (!variant) {
        throw new InvalidOrderError(`Unknown variantId: ${variantId}`);
      }
      const requested = input.items
        .filter((i) => i.variantId === variantId)
        .reduce((sum, i) => sum + i.quantity, 0);
      if (variant.stockQuantity < requested) {
        throw new StockShortageError(variantId, requested, variant.stockQuantity);
      }
      newStock.set(variantId, variant.stockQuantity - requested);
    }

    // Decrement stock
    for (const [variantId, stock] of newStock) {
      await tx
        .update(schema.productVariants)
        .set({ stockQuantity: stock })
        .where(eq(schema.productVariants.id, variantId));
    }

    // Insert the order
    const [order] = await tx
      .insert(schema.orders)
      .values({
        orderNumber,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        customerEmail: input.customerEmail,
        addressLine: input.addressLine,
        locality: input.locality,
        pincode: input.pincode,
        deliverySlot: input.deliverySlot,
        subtotalInr: totals.subtotalInr,
        discountInr: totals.discountInr,
        deliveryFeeInr: totals.deliveryFeeInr,
        totalInr: totals.totalInr,
        couponCode: input.couponCode ?? null,
        status: 'Confirmed',
        createdAt: new Date().toISOString(),
      })
      .returning();

    // Insert the order items
    for (const item of input.items) {
      const v = variantInfo.get(item.variantId)!;
      await tx.insert(schema.orderItems).values({
        orderId: order.id,
        variantId: item.variantId,
        productNameSnapshot: v.productName,
        packSizeSnapshot: v.packSize,
        quantity: item.quantity,
        unitPriceInr: v.sellingPriceInr,
      });
    }
  });

  return getOrderByNumber(orderNumber);
}

export async function getOrderByNumber(orderNumber: string): Promise<OrderWithItems> {
  const orders = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.orderNumber, orderNumber));
  if (orders.length === 0) {
    throw new OrderNotFoundError(`Order not found: ${orderNumber}`);
  }
  const order = orders[0];
  const items = await db
    .select()
    .from(schema.orderItems)
    .where(eq(schema.orderItems.orderId, order.id));
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerEmail: order.customerEmail,
    addressLine: order.addressLine,
    locality: order.locality,
    pincode: order.pincode,
    deliverySlot: order.deliverySlot,
    subtotalInr: order.subtotalInr,
    discountInr: order.discountInr,
    deliveryFeeInr: order.deliveryFeeInr,
    totalInr: order.totalInr,
    couponCode: order.couponCode,
    status: order.status,
    createdAt: order.createdAt,
    items: items.map((i) => ({
      id: i.id,
      orderId: i.orderId,
      variantId: i.variantId,
      productNameSnapshot: i.productNameSnapshot,
      packSizeSnapshot: i.packSizeSnapshot,
      quantity: i.quantity,
      unitPriceInr: i.unitPriceInr,
    })),
  };
}

async function generateOrderNumber(): Promise<string> {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 10; attempt++) {
    const num = `BB-${year}-${String(1000 + Math.floor(Math.random() * 9000))}`;
    const existing = await db
      .select({ id: schema.orders.id })
      .from(schema.orders)
      .where(eq(schema.orders.orderNumber, num));
    if (existing.length === 0) {
      return num;
    }
  }
  throw new Error('Failed to generate a unique order number');
}
