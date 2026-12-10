/** Types mirroring the verified Milestone 1–2 backend contracts (read-only reference). */

export interface ProductVariant {
  id: number;
  productId: number;
  packSize: string;
  sku: string;
  mrpInr: number;
  sellingPriceInr: number;
  stockQuantity: number;
}

export interface Product {
  id: number;
  name: string;
  brand: string;
  description: string | null;
  dietaryType: string;
  isOrganic: number;
  imageUrl: string | null;
  isActive: number;
  categoryName: string;
  categorySlug: string;
  variants: ProductVariant[];
}

export interface CategoryOption {
  slug: string;
  name: string;
  icon: string;
}

/** `POST /api/coupons/validate` — soft-invalid is still HTTP 200 with `valid:false`. */
export interface CouponValidateResponse {
  valid: boolean;
  code: string;
  discountInr?: number;
  error?: string;
}

export interface OrderItemInput {
  variantId: number;
  quantity: number;
}

export interface CreateOrderRequest {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  addressLine: string;
  locality: string;
  pincode: string;
  deliverySlot: string;
  items: OrderItemInput[];
  couponCode?: string;
}

export interface OrderItem {
  id: number;
  orderId: number;
  variantId: number;
  productNameSnapshot: string;
  packSizeSnapshot: string;
  quantity: number;
  unitPriceInr: number;
}

export interface Order {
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
  items: OrderItem[];
}

/** `POST /api/ai/recipe-to-cart` */
export interface RecipeCartItem {
  variantId: number;
  productId: number;
  productName: string;
  brand: string;
  packSize: string;
  sku: string;
  quantity: number;
  unitPriceInr: number;
  mrpInr: number;
  stockQuantity: number;
  reason: string;
}

export interface RecipeToCartResult {
  source: 'llm' | 'offline';
  recipe: string;
  servings: number;
  items: RecipeCartItem[];
  unmatchedIngredients: string[];
  totalInr: number;
  notes?: string;
}

/** `POST /api/ai/substitutes` */
export interface SubstituteItem {
  variantId: number;
  productId: number;
  productName: string;
  brand: string;
  packSize: string;
  sku: string;
  mrpInr: number;
  sellingPriceInr: number;
  stockQuantity: number;
  categoryName: string;
  categorySlug: string;
  reason: string;
  sameProduct: boolean;
}

export interface SubstitutesResult {
  source: 'llm' | 'offline';
  variantId: number;
  productName: string;
  packSize: string;
  sku: string;
  sellingPriceInr: number;
  stockQuantity: number;
  categoryName: string;
  categorySlug: string;
  substitutes: SubstituteItem[];
  notes?: string;
}

/** Cart line snapshot — keyed by `variantId` so different pack sizes coexist. */
export interface CartLine {
  variantId: number;
  productId: number;
  productName: string;
  brand: string;
  packSize: string;
  sku: string;
  mrpInr: number;
  sellingPriceInr: number;
  stockQuantity: number;
  quantity: number;
}
