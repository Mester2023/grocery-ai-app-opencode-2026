import { eq } from 'drizzle-orm';
import * as schema from '../db/schema';
import { db } from '../db';

export interface CouponValidationResult {
  valid: boolean;
  discountInr?: number;
  error?: string;
}

export async function validateCoupon(code: string, subtotalInr: number): Promise<CouponValidationResult> {
  const [coupon] = await db
    .select()
    .from(schema.coupons)
    .where(eq(schema.coupons.code, code));

  if (!coupon || coupon.isActive !== 1) {
    return { valid: false, error: 'Coupon not found or inactive' };
  }

  if (subtotalInr < coupon.minOrderInr) {
    return { valid: false, error: 'Minimum order amount not met' };
  }

  let discountInr: number;
  if (coupon.discountType === 'FLAT') {
    discountInr = Math.min(coupon.discountValue, subtotalInr);
  } else if (coupon.discountType === 'PERCENT') {
    discountInr = Math.min(Math.round((subtotalInr * coupon.discountValue) / 100), coupon.maxDiscountInr);
  } else {
    return { valid: false, error: 'Unknown coupon discount type' };
  }

  return { valid: true, discountInr };
}
