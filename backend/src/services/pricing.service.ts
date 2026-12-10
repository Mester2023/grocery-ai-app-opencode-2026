export const FREE_DELIVERY_THRESHOLD_INR = 1499;
export const DELIVERY_FEE_LOW_INR = 130;
export const DELIVERY_FEE_HIGH_INR = 10;

export function computeDeliveryFee(subtotalAfterDiscountInr: number): number {
  return subtotalAfterDiscountInr >= FREE_DELIVERY_THRESHOLD_INR ? DELIVERY_FEE_HIGH_INR : DELIVERY_FEE_LOW_INR;
}

export interface OrderTotals {
  subtotalInr: number;
  discountInr: number;
  deliveryFeeInr: number;
  totalInr: number;
}

export function computeOrderTotals(subtotalInr: number, discountInr: number): OrderTotals {
  const subtotalAfterDiscountInr = subtotalInr - discountInr;
  const deliveryFeeInr = computeDeliveryFee(subtotalAfterDiscountInr);
  const totalInr = subtotalAfterDiscountInr + deliveryFeeInr;
  return { subtotalInr, discountInr, deliveryFeeInr, totalInr };
}
