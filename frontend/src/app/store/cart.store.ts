import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  computeDeliveryFeeInr,
  DELIVERY_FEE_REDUCED_INR,
  FREE_DELIVERY_THRESHOLD_INR,
} from '../core/api.config';
import { CartLine, OrderItemInput, Product, ProductVariant } from '../models/catalog.model';
import { ApiService, apiErrorMessage } from '../services/api.service';

const STORAGE_KEY = 'bb-cart-v1';

function loadInitialLines(): CartLine[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (l): l is CartLine =>
        typeof l === 'object' &&
        l !== null &&
        typeof (l as CartLine).variantId === 'number' &&
        typeof (l as CartLine).quantity === 'number' &&
        typeof (l as CartLine).sellingPriceInr === 'number',
    );
  } catch {
    return [];
  }
}

/**
 * Signal-based cart store. Lines are keyed by `variantId` (pack-level), so
 * "1 kg" and "5 kg" of the same product coexist as separate lines.
 * Persisted to localStorage; quantities are capped at `stockQuantity`.
 */
@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly api = inject(ApiService);

  readonly items = signal<CartLine[]>(loadInitialLines());
  readonly drawerOpen = signal(false);
  /** AI overlays live here so any routed page (shop cards, header) can open them. */
  readonly aiRecipeOpen = signal(false);
  readonly substitutesVariantId = signal<number | null>(null);

  // Coupon state (discount is optimistic — backend re-validates on order creation).
  readonly couponCode = signal('');
  readonly couponDiscountInr = signal(0);
  readonly couponError = signal<string | null>(null);
  readonly couponApplying = signal(false);
  readonly couponApplied = signal(false);

  readonly lineCount = computed(() => this.items().length);
  readonly itemCount = computed(() => this.items().reduce((sum, l) => sum + l.quantity, 0));
  readonly subtotalInr = computed(() =>
    this.items().reduce((sum, l) => sum + l.sellingPriceInr * l.quantity, 0),
  );
  readonly mrpTotalInr = computed(() =>
    this.items().reduce((sum, l) => sum + l.mrpInr * l.quantity, 0),
  );
  readonly savingsVsMrpInr = computed(() => Math.max(0, this.mrpTotalInr() - this.subtotalInr()));
  readonly discountInr = computed(() => (this.couponApplied() ? this.couponDiscountInr() : 0));
  readonly subtotalAfterDiscountInr = computed(() =>
    Math.max(0, this.subtotalInr() - this.discountInr()),
  );
  /** Backend rule: ₹10 delivery at/above ₹1,499 after discount, else ₹130. */
  readonly deliveryFeeInr = computed(() => computeDeliveryFeeInr(this.subtotalAfterDiscountInr()));
  readonly totalInr = computed(() => this.subtotalAfterDiscountInr() + this.deliveryFeeInr());

  readonly freeDeliveryProgressPct = computed(() =>
    Math.min(100, Math.round((this.subtotalAfterDiscountInr() / FREE_DELIVERY_THRESHOLD_INR) * 100)),
  );
  readonly amountToReducedDeliveryInr = computed(() =>
    Math.max(0, FREE_DELIVERY_THRESHOLD_INR - this.subtotalAfterDiscountInr()),
  );
  readonly hasReducedDelivery = computed(
    () => this.subtotalAfterDiscountInr() >= FREE_DELIVERY_THRESHOLD_INR,
  );
  readonly reducedDeliveryFeeInr = DELIVERY_FEE_REDUCED_INR;
  readonly thresholdInr = FREE_DELIVERY_THRESHOLD_INR;

  quantityOf(variantId: number): number {
    return this.items().find((l) => l.variantId === variantId)?.quantity ?? 0;
  }

  addProductVariant(product: Product, variant: ProductVariant, quantity = 1): void {
    this.addLine(
      {
        variantId: variant.id,
        productId: product.id,
        productName: product.name,
        brand: product.brand,
        packSize: variant.packSize,
        sku: variant.sku,
        mrpInr: variant.mrpInr,
        sellingPriceInr: variant.sellingPriceInr,
        stockQuantity: variant.stockQuantity,
        quantity,
      },
    );
  }

  addLine(line: CartLine): void {
    if (line.stockQuantity <= 0) return;
    const cappedQty = Math.max(1, Math.min(line.quantity, line.stockQuantity));
    this.items.update((lines) => {
      const idx = lines.findIndex((l) => l.variantId === line.variantId);
      if (idx === -1) return [...lines, { ...line, quantity: cappedQty }];
      const next = [...lines];
      next[idx] = {
        ...next[idx],
        quantity: Math.min(next[idx].quantity + cappedQty, next[idx].stockQuantity),
      };
      return next;
    });
    this.persist();
  }

  /** Add `quantity` to an existing line (recipe modal "add all"); caps at stock. */
  addQuantity(variantId: number, quantity: number): void {
    const line = this.items().find((l) => l.variantId === variantId);
    if (!line) return;
    this.setQuantity(variantId, line.quantity + quantity);
  }

  setQuantity(variantId: number, quantity: number): void {
    if (!Number.isFinite(quantity) || quantity <= 0) {
      this.remove(variantId);
      return;
    }
    this.items.update((lines) =>
      lines.map((l) =>
        l.variantId === variantId ? { ...l, quantity: Math.min(quantity, l.stockQuantity) } : l,
      ),
    );
    this.persist();
  }

  increment(variantId: number): void {
    this.setQuantity(variantId, this.quantityOf(variantId) + 1);
  }

  decrement(variantId: number): void {
    this.setQuantity(variantId, this.quantityOf(variantId) - 1);
  }

  remove(variantId: number): void {
    this.items.update((lines) => lines.filter((l) => l.variantId !== variantId));
    this.persist();
  }

  clear(): void {
    this.items.set([]);
    this.couponCode.set('');
    this.couponDiscountInr.set(0);
    this.couponError.set(null);
    this.couponApplied.set(false);
    this.persist();
  }

  async applyCoupon(code: string): Promise<boolean> {
    const trimmed = code.trim().toUpperCase();
    this.couponError.set(null);
    if (!trimmed) {
      this.couponError.set('Enter a coupon code.');
      return false;
    }
    if (this.subtotalInr() <= 0) {
      this.couponError.set('Add items to your cart first.');
      return false;
    }
    this.couponApplying.set(true);
    try {
      const res = await firstValueFrom(this.api.validateCoupon(trimmed, this.subtotalInr()));
      if (res.valid && res.discountInr !== undefined) {
        this.couponCode.set(res.code);
        this.couponDiscountInr.set(res.discountInr);
        this.couponApplied.set(true);
        return true;
      }
      this.couponApplied.set(false);
      this.couponDiscountInr.set(0);
      this.couponError.set(res.error ?? 'This coupon is not valid for your cart.');
      return false;
    } catch (err) {
      this.couponApplied.set(false);
      this.couponError.set(apiErrorMessage(err, 'Could not validate the coupon.'));
      return false;
    } finally {
      this.couponApplying.set(false);
    }
  }

  removeCoupon(): void {
    this.couponCode.set('');
    this.couponDiscountInr.set(0);
    this.couponError.set(null);
    this.couponApplied.set(false);
  }

  toOrderItems(): OrderItemInput[] {
    return this.items().map((l) => ({ variantId: l.variantId, quantity: l.quantity }));
  }

  openDrawer(): void {
    this.drawerOpen.set(true);
  }

  closeDrawer(): void {
    this.drawerOpen.set(false);
  }

  private persist(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.items()));
    } catch {
      // Storage full/blocked — cart still works in-memory for the session.
    }
  }
}
