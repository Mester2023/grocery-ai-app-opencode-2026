import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { inr } from '../../core/format';
import { CartStore } from '../../store/cart.store';

@Component({
  selector: 'app-cart-drawer',
  imports: [RouterLink],
  template: `
    @if (cart.drawerOpen()) {
      <div class="backdrop" (click)="cart.closeDrawer()" aria-hidden="true"></div>
      <aside class="drawer" aria-label="Shopping cart">
        <div class="drawer-head">
          <h2>Your Cart <span class="count">({{ cart.itemCount() }})</span></h2>
          <button type="button" class="icon-btn" (click)="cart.closeDrawer()" aria-label="Close cart">✕</button>
        </div>

        <div class="delivery-box">
          @if (cart.hasReducedDelivery()) {
            <p class="ok">
              🎉 ₹{{ cart.reducedDeliveryFeeInr }} delivery unlocked — orders of
              {{ fmt(cart.thresholdInr) }}+ (after discount) get the reduced fee.
            </p>
          } @else if (cart.itemCount() > 0) {
            <p>
              Add <strong>{{ fmt(cart.amountToReducedDeliveryInr()) }}</strong> more to unlock
              ₹{{ cart.reducedDeliveryFeeInr }} delivery ({{ fmt(cart.thresholdInr) }}+ after discount;
              standard fee is ₹130).
            </p>
          } @else {
            <p>Add items worth {{ fmt(cart.thresholdInr) }}+ for ₹{{ cart.reducedDeliveryFeeInr }} delivery.</p>
          }
          <div class="progress" role="progressbar" [attr.aria-valuenow]="cart.freeDeliveryProgressPct()" aria-valuemin="0" aria-valuemax="100">
            <div class="progress-fill" [style.width.%]="cart.freeDeliveryProgressPct()"></div>
          </div>
          <p class="progress-label">{{ cart.freeDeliveryProgressPct() }}% of {{ fmt(cart.thresholdInr) }}</p>
        </div>

        @if (cart.items().length === 0) {
          <div class="empty">
            <p class="empty-icon">🧺</p>
            <p>Your cart is empty.</p>
            <button type="button" class="primary" (click)="cart.closeDrawer()">Continue shopping</button>
          </div>
        } @else {
          <ul class="lines">
            @for (line of cart.items(); track line.variantId) {
              <li class="line">
                <div class="line-info">
                  <strong>{{ line.productName }}</strong>
                  <span>{{ line.brand }} · {{ line.packSize }} · {{ line.sku }}</span>
                  <span class="unit">{{ fmt(line.sellingPriceInr) }} each</span>
                </div>
                <div class="line-actions">
                  <div class="stepper">
                    <button type="button" (click)="cart.decrement(line.variantId)" aria-label="Decrease">−</button>
                    <span>{{ line.quantity }}</span>
                    <button type="button" (click)="cart.increment(line.variantId)" aria-label="Increase">+</button>
                  </div>
                  <span class="line-total">{{ fmt(line.sellingPriceInr * line.quantity) }}</span>
                  <button type="button" class="remove" (click)="cart.remove(line.variantId)">Remove</button>
                </div>
                @if (line.quantity >= line.stockQuantity) {
                  <p class="stock-note">Max available stock reached ({{ line.stockQuantity }}).</p>
                }
              </li>
            }
          </ul>

          <section class="coupon">
            <h3>Promo code</h3>
            @if (cart.couponApplied()) {
              <div class="applied">
                <span>🎟️ {{ cart.couponCode() }} applied — {{ fmt(cart.couponDiscountInr()) }} off</span>
                <button type="button" (click)="cart.removeCoupon()">Remove</button>
              </div>
            } @else {
              <div class="coupon-row">
                <input
                  type="text"
                  placeholder="Try BBFIRST100 or FRESH15"
                  [value]="couponInput()"
                  (input)="couponInput.set($any($event.target).value)"
                  aria-label="Coupon code"
                />
                <button type="button" [disabled]="cart.couponApplying()" (click)="apply()">
                  {{ cart.couponApplying() ? 'Checking…' : 'Apply' }}
                </button>
              </div>
            }
            @if (cart.couponError()) {
              <p class="error">{{ cart.couponError() }}</p>
            }
            <p class="hint">Discount is re-validated by the server at checkout.</p>
          </section>

          <section class="bill">
            <div><span>Subtotal</span><span>{{ fmt(cart.subtotalInr()) }}</span></div>
            @if (cart.discountInr() > 0) {
              <div class="green"><span>Coupon discount</span><span>− {{ fmt(cart.discountInr()) }}</span></div>
            }
            <div>
              <span>Delivery fee</span>
              <span>{{ cart.deliveryFeeInr() === 0 ? '—' : fmt(cart.deliveryFeeInr()) }}</span>
            </div>
            @if (cart.savingsVsMrpInr() > 0) {
              <div class="green"><span>You save vs MRP</span><span>{{ fmt(cart.savingsVsMrpInr()) }}</span></div>
            }
            <div class="total"><span>Total</span><span>{{ fmt(cart.totalInr()) }}</span></div>
          </section>

          <div class="footer">
            <button type="button" class="clear" (click)="cart.clear()">Clear cart</button>
            <a class="checkout-btn" routerLink="/checkout" (click)="cart.closeDrawer()">Proceed to Checkout</a>
          </div>
        }
      </aside>
    }
  `,
  styles: [
    `
      .backdrop {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.45);
        z-index: 50;
      }
      .drawer {
        position: fixed;
        top: 0;
        right: 0;
        height: 100dvh;
        width: min(430px, 100vw);
        background: #fff;
        z-index: 51;
        box-shadow: -12px 0 32px rgba(15, 23, 42, 0.22);
        display: flex;
        flex-direction: column;
        overflow-y: auto;
        animation: slide-in 0.22s ease-out;
      }
      @keyframes slide-in {
        from {
          transform: translateX(40px);
          opacity: 0.4;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }
      .drawer-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16px 18px;
        border-bottom: 1px solid #e5eadf;
        position: sticky;
        top: 0;
        background: #fff;
      }
      .drawer-head h2 {
        margin: 0;
        font-size: 1.15rem;
      }
      .count {
        color: #65a30d;
      }
      .icon-btn {
        border: 0;
        background: #f1f5ef;
        width: 36px;
        height: 36px;
        border-radius: 999px;
        cursor: pointer;
        font-size: 1rem;
      }
      .delivery-box {
        margin: 14px 18px 0;
        background: #f7fbef;
        border: 1px solid #d9e8c8;
        border-radius: 14px;
        padding: 12px 14px;
        font-size: 0.86rem;
      }
      .delivery-box p {
        margin: 0 0 8px;
      }
      .delivery-box .ok {
        color: #15803d;
        font-weight: 700;
      }
      .progress {
        height: 10px;
        background: #e2e8f0;
        border-radius: 999px;
        overflow: hidden;
      }
      .progress-fill {
        height: 100%;
        background: linear-gradient(90deg, #65a30d, #15803d);
        border-radius: 999px;
        transition: width 0.3s ease;
      }
      .progress-label {
        margin-top: 6px !important;
        font-size: 0.72rem;
        color: #64748b;
      }
      .empty {
        padding: 48px 24px;
        text-align: center;
        color: #475569;
      }
      .empty-icon {
        font-size: 3rem;
        margin: 0;
      }
      .primary {
        background: #14532d;
        color: #fff;
        border: 0;
        border-radius: 999px;
        padding: 10px 18px;
        font: inherit;
        font-weight: 700;
        cursor: pointer;
      }
      .lines {
        list-style: none;
        margin: 0;
        padding: 14px 18px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .line {
        border: 1px solid #e5eadf;
        border-radius: 14px;
        padding: 12px;
      }
      .line-info {
        display: flex;
        flex-direction: column;
        gap: 2px;
        font-size: 0.84rem;
        color: #475569;
      }
      .line-info strong {
        color: #1e293b;
        font-size: 0.95rem;
      }
      .unit {
        font-size: 0.76rem;
        color: #94a3b8;
      }
      .line-actions {
        margin-top: 10px;
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .stepper {
        display: flex;
        align-items: center;
        gap: 10px;
        border: 1px solid #15803d;
        border-radius: 999px;
        padding: 4px 8px;
        font-weight: 800;
        color: #14532d;
      }
      .stepper button {
        border: 0;
        background: transparent;
        font-size: 1.05rem;
        font-weight: 800;
        color: #15803d;
        cursor: pointer;
        width: 24px;
      }
      .line-total {
        font-weight: 800;
        margin-left: auto;
      }
      .remove {
        border: 0;
        background: none;
        color: #dc2626;
        font: inherit;
        font-size: 0.8rem;
        font-weight: 700;
        cursor: pointer;
      }
      .stock-note {
        margin: 6px 0 0;
        font-size: 0.74rem;
        color: #9a3412;
      }
      .coupon,
      .bill {
        margin: 0 18px 14px;
        border-top: 1px dashed #dbe5d2;
        padding-top: 14px;
      }
      .coupon h3 {
        margin: 0 0 10px;
        font-size: 0.95rem;
      }
      .coupon-row {
        display: flex;
        gap: 8px;
      }
      .coupon-row input {
        flex: 1;
        font: inherit;
        padding: 10px 12px;
        border: 1px solid #cbd5c0;
        border-radius: 10px;
        text-transform: uppercase;
      }
      .coupon-row button {
        border: 0;
        background: #65a30d;
        color: #fff;
        border-radius: 10px;
        padding: 10px 16px;
        font: inherit;
        font-weight: 700;
        cursor: pointer;
      }
      .coupon-row button:disabled {
        opacity: 0.6;
      }
      .applied {
        display: flex;
        justify-content: space-between;
        align-items: center;
        background: #f0fdf4;
        border: 1px solid #bbf7d0;
        border-radius: 10px;
        padding: 10px 12px;
        font-weight: 700;
        color: #166534;
        font-size: 0.88rem;
      }
      .applied button {
        border: 0;
        background: none;
        color: #dc2626;
        font: inherit;
        font-weight: 700;
        cursor: pointer;
      }
      .error {
        color: #b91c1c;
        font-size: 0.84rem;
        margin: 8px 0 0;
      }
      .hint {
        color: #94a3b8;
        font-size: 0.74rem;
        margin: 8px 0 0;
      }
      .bill div {
        display: flex;
        justify-content: space-between;
        padding: 5px 0;
        font-size: 0.9rem;
      }
      .bill .green {
        color: #15803d;
        font-weight: 700;
      }
      .bill .total {
        border-top: 1px solid #e5eadf;
        margin-top: 6px;
        padding-top: 10px;
        font-size: 1.05rem;
        font-weight: 800;
      }
      .footer {
        margin-top: auto;
        padding: 16px 18px 22px;
        display: flex;
        gap: 10px;
        align-items: center;
      }
      .clear {
        border: 0;
        background: none;
        color: #dc2626;
        font: inherit;
        font-weight: 700;
        cursor: pointer;
      }
      .checkout-btn {
        flex: 1;
        text-align: center;
        background: #14532d;
        color: #fff;
        text-decoration: none;
        border-radius: 12px;
        padding: 13px 16px;
        font-weight: 800;
      }
    `,
  ],
})
export class CartDrawerComponent {
  readonly cart = inject(CartStore);
  readonly couponInput = signal('');
  readonly fmt = inr;

  async apply(): Promise<void> {
    const ok = await this.cart.applyCoupon(this.couponInput());
    if (ok) this.couponInput.set('');
  }
}
