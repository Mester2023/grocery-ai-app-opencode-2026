import { InjectionToken } from '@angular/core';

/** Backend API base — Milestone 3 plan contract. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => 'http://localhost:8000/api',
});

/**
 * Delivery-fee rule — MUST match the verified backend contract
 * (`backend/src/services/pricing.service.ts`, Milestones 1–2):
 *   fee ₹10 when (subtotalInr − discountInr) >= ₹1,499, else ₹130.
 *
 * NOTE (discrepancy flagged for the lead): `_PLAN.md` / `_SPEC.md` prose says
 * "₹499 free delivery / ₹30 fee", but the shipped, test-verified backend uses
 * ₹1,499 → ₹10 / else ₹130. The UI mirrors the backend so displayed totals
 * match `POST /api/orders` exactly. Do not "fix" to ₹499 here without
 * changing the backend constant + its tests together.
 */
export const FREE_DELIVERY_THRESHOLD_INR = 1499;
export const DELIVERY_FEE_STANDARD_INR = 130;
export const DELIVERY_FEE_REDUCED_INR = 10;

export function computeDeliveryFeeInr(subtotalAfterDiscountInr: number): number {
  if (subtotalAfterDiscountInr <= 0) return 0;
  return subtotalAfterDiscountInr >= FREE_DELIVERY_THRESHOLD_INR
    ? DELIVERY_FEE_REDUCED_INR
    : DELIVERY_FEE_STANDARD_INR;
}
