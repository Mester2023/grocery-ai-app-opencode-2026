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
        background: var(--glass-dim);
        /* Was blur(6px) — far too weak to notice. Now the whole shop
           behind the drawer visibly frosts and saturates. */
        -webkit-backdrop-filter: blur(16px) saturate(1.7);
        backdrop-filter: blur(16px) saturate(1.7);
        z-index: 50;
      }
      .drawer {
        position: fixed;
        top: 0;
        right: 0;
        height: 100dvh;
        width: min(438px, 100vw);
        background: linear-gradient(
          180deg,
          rgba(220, 252, 231, 0.66),
          rgba(255, 255, 255, 0.68) 55%,
          rgba(254, 249, 195, 0.6)
        );
        -webkit-backdrop-filter: var(--glass-blur-strong);
        backdrop-filter: var(--glass-blur-strong);
        border-left: 1px solid var(--glass-border-light);
        border-radius: var(--radius-panel) 0 0 var(--radius-panel);
        z-index: 51;
        box-shadow:
          -24px 0 64px rgba(15, 35, 22, 0.28),
          inset 1px 0 0 rgba(255, 255, 255, 0.9),
          inset 0 0 0 1px rgba(255, 255, 255, 0.35);
        display: flex;
        flex-direction: column;
        overflow-y: auto;
        animation: slide-in 0.28s var(--ease-apple);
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
        padding: 18px 20px;
        border-bottom: 1px solid var(--glass-border-light);
        position: sticky;
        top: 0;
        z-index: 1;
        background: var(--glass-bg-soft);
        -webkit-backdrop-filter: var(--glass-blur);
        backdrop-filter: var(--glass-blur);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7);
      }
      .drawer-head h2 {
        margin: 0;
        font-size: 1.15rem;
        letter-spacing: -0.02em;
      }
      .count {
        color: #65a30d;
      }
      .icon-btn {
        border: 1px solid var(--glass-border);
        background: var(--glass-bg-soft);
        width: 36px;
        height: 36px;
        border-radius: var(--radius-pill);
        cursor: pointer;
        font-size: 1rem;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
        transition: transform 0.15s var(--ease-apple);
      }
      .icon-btn:active {
        transform: scale(0.92);
      }
      .delivery-box {
        margin: 16px 18px 0;
        background: var(--glass-bg-tint);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        border: 1px solid rgba(101, 163, 13, 0.24);
        border-radius: 18px;
        padding: 14px 16px;
        font-size: 0.86rem;
        line-height: 1.45;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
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
        background: rgba(100, 116, 139, 0.18);
        box-shadow: inset 0 1px 3px rgba(20, 50, 30, 0.12);
        border-radius: var(--radius-pill);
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
        background: var(--bb-green-900);
        color: #fff;
        border: 0;
        border-radius: var(--radius-pill);
        padding: 11px 20px;
        font: inherit;
        font-weight: 700;
        cursor: pointer;
        box-shadow:
          0 6px 18px rgba(20, 83, 45, 0.22),
          inset 0 1px 0 rgba(255, 255, 255, 0.22);
        transition:
          transform 0.18s var(--ease-apple),
          filter 0.18s ease;
      }
      .primary:hover {
        filter: brightness(1.08);
      }
      .primary:active {
        transform: scale(0.97);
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
        /* Translucent layer over the already-frosted drawer (no own blur —
           nested backdrop blurs compound and cost scroll performance). */
        background: var(--glass-bg-soft);
        border: 1px solid var(--glass-border);
        border-radius: 18px;
        padding: 13px 14px;
        box-shadow: var(--glass-shadow-sm);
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
        border: 1px solid rgba(21, 128, 61, 0.45);
        background: rgba(255, 255, 255, 0.55);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.85);
        border-radius: var(--radius-pill);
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
        transition: transform 0.15s var(--ease-apple);
      }
      .stepper button:active {
        transform: scale(0.85);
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
        border-top: 1px solid var(--glass-border);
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
        padding: 11px 13px;
        border: 1px solid var(--glass-border-strong);
        border-radius: 14px;
        background: var(--glass-bg-soft);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
        text-transform: uppercase;
        transition:
          border-color 0.18s ease,
          box-shadow 0.18s ease;
      }
      .coupon-row input:focus {
        border-color: rgba(21, 128, 61, 0.5);
        box-shadow: var(--focus-ring);
        outline: none;
      }
      .coupon-row button {
        border: 0;
        background: var(--bb-green-600);
        color: #fff;
        border-radius: 14px;
        padding: 10px 17px;
        font: inherit;
        font-weight: 700;
        cursor: pointer;
        box-shadow:
          0 5px 14px rgba(101, 163, 13, 0.25),
          inset 0 1px 0 rgba(255, 255, 255, 0.3);
        transition:
          transform 0.15s var(--ease-apple),
          filter 0.15s ease;
      }
      .coupon-row button:hover {
        filter: brightness(1.07);
      }
      .coupon-row button:active {
        transform: scale(0.97);
      }
      .coupon-row button:disabled {
        opacity: 0.6;
      }
      .applied {
        display: flex;
        justify-content: space-between;
        align-items: center;
        background: rgba(240, 253, 244, 0.82);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        border: 1px solid rgba(21, 128, 61, 0.28);
        border-radius: 14px;
        padding: 11px 13px;
        font-weight: 700;
        color: #166534;
        font-size: 0.88rem;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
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
        border-top: 1px solid var(--glass-border);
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
        position: sticky;
        bottom: 0;
        background: var(--glass-bg-soft);
        -webkit-backdrop-filter: var(--glass-blur);
        backdrop-filter: var(--glass-blur);
        border-top: 1px solid var(--glass-border);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7);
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
        background: var(--bb-green-900);
        color: #fff;
        text-decoration: none;
        border-radius: var(--radius-pill);
        padding: 14px 16px;
        font-weight: 800;
        box-shadow:
          0 8px 20px rgba(20, 83, 45, 0.25),
          inset 0 1px 0 rgba(255, 255, 255, 0.22);
        transition:
          transform 0.18s var(--ease-apple),
          filter 0.18s ease;
      }
      .checkout-btn:hover {
        filter: brightness(1.08);
      }
      .checkout-btn:active {
        transform: scale(0.98);
      }
      @media (max-width: 480px) {
        .drawer {
          width: 100vw;
          border-radius: 0;
          border-left: 0;
        }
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
