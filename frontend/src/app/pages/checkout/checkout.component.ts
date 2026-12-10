import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { inr } from '../../core/format';
import { ApiService, apiErrorMessage } from '../../services/api.service';
import { CartStore } from '../../store/cart.store';

export const DELIVERY_SLOTS = [
  'Express 90 Mins',
  'Today 6 PM – 9 PM',
  'Tomorrow 7 AM – 10 AM',
  'Tomorrow 12 PM – 3 PM',
] as const;

@Component({
  selector: 'app-checkout',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <main class="wrap">
      <h1>Checkout</h1>

      @if (cart.items().length === 0) {
        <div class="empty">
          <p class="empty-icon">🧺</p>
          <p>Your cart is empty — add some groceries first.</p>
          <a routerLink="/">Browse products</a>
        </div>
      } @else {
        <div class="layout">
          <form class="form" [formGroup]="form" (ngSubmit)="placeOrder()" novalidate>
            <h2>Delivery details</h2>

            <label>Full name
              <input formControlName="customerName" autocomplete="name" placeholder="Priya Sharma" />
            </label>
            @if (showError('customerName')) { <p class="field-error">Name is required.</p> }

            <div class="two">
              <label>Phone
                <input formControlName="customerPhone" autocomplete="tel" inputmode="tel" placeholder="98XXXXXXXX" />
              </label>
              <label>Email
                <input formControlName="customerEmail" type="email" autocomplete="email" placeholder="you@example.in" />
              </label>
            </div>
            @if (showError('customerPhone')) { <p class="field-error">Enter a valid phone number (10 digits).</p> }
            @if (showError('customerEmail')) { <p class="field-error">Enter a valid email address.</p> }

            <label>Flat / House No. &amp; Street
              <input formControlName="addressLine" autocomplete="address-line1" placeholder="Flat 402, 5th Cross, MG Road" />
            </label>
            @if (showError('addressLine')) { <p class="field-error">Address is required.</p> }

            <div class="two">
              <label>Area / Locality
                <input formControlName="locality" autocomplete="address-line2" placeholder="Indiranagar" />
              </label>
              <label>Pincode
                <input formControlName="pincode" autocomplete="postal-code" inputmode="numeric" placeholder="560001" />
              </label>
            </div>
            @if (showError('locality')) { <p class="field-error">Locality is required.</p> }
            @if (showError('pincode')) { <p class="field-error">Pincode must be 6 digits.</p> }

            <h2 class="slot-title">Delivery slot</h2>
            <div class="slots" role="radiogroup" aria-label="Delivery slot">
              @for (slot of slots; track slot) {
                <label class="slot" [class.active]="form.controls.deliverySlot.value === slot">
                  <input type="radio" formControlName="deliverySlot" [value]="slot" />
                  <span>{{ slot }}</span>
                </label>
              }
            </div>

            @if (orderError()) {
              <p class="error">{{ orderError() }}</p>
            }

            <button type="submit" class="place" [disabled]="submitting()">
              {{ submitting() ? 'Placing order…' : 'Place order · ' + fmt(cart.totalInr()) }}
            </button>
            <p class="note">Totals are re-checked by the server; coupon &amp; stock are validated again on order creation.</p>
          </form>

          <aside class="summary">
            <h2>Order summary</h2>
            <ul>
              @for (line of cart.items(); track line.variantId) {
                <li>
                  <span>{{ line.productName }} <small>{{ line.packSize }} × {{ line.quantity }}</small></span>
                  <span>{{ fmt(line.sellingPriceInr * line.quantity) }}</span>
                </li>
              }
            </ul>

            <div class="delivery-box">
              @if (cart.hasReducedDelivery()) {
                <p class="ok">🎉 ₹{{ cart.reducedDeliveryFeeInr }} delivery — {{ fmt(cart.thresholdInr) }}+ after discount unlocked.</p>
              } @else {
                <p>Add {{ fmt(cart.amountToReducedDeliveryInr()) }} more for ₹{{ cart.reducedDeliveryFeeInr }} delivery ({{ fmt(cart.thresholdInr) }}+ after discount).</p>
              }
              <div class="progress">
                <div class="progress-fill" [style.width.%]="cart.freeDeliveryProgressPct()"></div>
              </div>
            </div>

            @if (cart.couponApplied()) {
              <div class="applied">
                <span>🎟️ {{ cart.couponCode() }} — {{ fmt(cart.couponDiscountInr()) }} off</span>
                <button type="button" (click)="cart.removeCoupon()">Remove</button>
              </div>
            } @else {
              <div class="coupon-row">
                <input
                  type="text"
                  placeholder="Coupon code (BBFIRST100 / FRESH15)"
                  [value]="couponInput()"
                  (input)="couponInput.set($any($event.target).value)"
                  aria-label="Coupon code"
                />
                <button type="button" [disabled]="cart.couponApplying()" (click)="applyCoupon()">
                  {{ cart.couponApplying() ? 'Checking…' : 'Apply' }}
                </button>
              </div>
              @if (cart.couponError()) {
                <p class="field-error">{{ cart.couponError() }}</p>
              }
            }

            <div class="bill">
              <div><span>Subtotal</span><span>{{ fmt(cart.subtotalInr()) }}</span></div>
              @if (cart.discountInr() > 0) {
                <div class="green"><span>Discount</span><span>− {{ fmt(cart.discountInr()) }}</span></div>
              }
              <div><span>Delivery fee</span><span>{{ fmt(cart.deliveryFeeInr()) }}</span></div>
              <div class="total"><span>Total</span><span>{{ fmt(cart.totalInr()) }}</span></div>
            </div>
          </aside>
        </div>
      }
    </main>
  `,
  styles: [
    `
      .wrap {
        max-width: 1100px;
        margin: 0 auto;
        padding: 24px 16px 56px;
      }
      h1 {
        color: #14532d;
        margin: 0 0 18px;
      }
      .layout {
        display: grid;
        grid-template-columns: 1.4fr 1fr;
        gap: 20px;
        align-items: start;
      }
      @media (max-width: 860px) {
        .layout {
          grid-template-columns: 1fr;
        }
      }
      .form,
      .summary {
        background: #fff;
        border: 1px solid #e5eadf;
        border-radius: 18px;
        padding: 22px;
      }
      h2 {
        margin: 0 0 14px;
        font-size: 1.08rem;
      }
      .slot-title {
        margin-top: 18px;
      }
      label {
        display: flex;
        flex-direction: column;
        gap: 6px;
        font-size: 0.84rem;
        font-weight: 700;
        color: #475569;
        margin-bottom: 12px;
      }
      input:not([type='radio']) {
        font: inherit;
        font-weight: 400;
        padding: 11px 12px;
        border: 1px solid #cbd5c0;
        border-radius: 11px;
      }
      .two {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
      }
      @media (max-width: 560px) {
        .two {
          grid-template-columns: 1fr;
        }
      }
      .field-error {
        color: #b91c1c;
        font-size: 0.8rem;
        margin: -6px 0 10px;
      }
      .slots {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
      }
      @media (max-width: 560px) {
        .slots {
          grid-template-columns: 1fr;
        }
      }
      .slot {
        flex-direction: row;
        align-items: center;
        gap: 10px;
        border: 1.5px solid #dbe5d2;
        border-radius: 13px;
        padding: 13px 14px;
        cursor: pointer;
        margin-bottom: 0;
        font-weight: 600;
        color: #1e293b;
      }
      .slot.active {
        border-color: #15803d;
        background: #f0fdf4;
      }
      .slot input {
        accent-color: #15803d;
      }
      .error {
        color: #b91c1c;
        background: #fef2f2;
        border: 1px solid #fecaca;
        border-radius: 10px;
        padding: 11px 13px;
        font-size: 0.9rem;
        margin: 16px 0 0;
      }
      .place {
        margin-top: 18px;
        width: 100%;
        border: 0;
        border-radius: 13px;
        background: #14532d;
        color: #fff;
        padding: 15px 18px;
        font: inherit;
        font-weight: 800;
        font-size: 1rem;
        cursor: pointer;
      }
      .place:disabled {
        opacity: 0.6;
      }
      .note {
        color: #94a3b8;
        font-size: 0.76rem;
        text-align: center;
        margin: 10px 0 0;
      }
      .summary ul {
        list-style: none;
        margin: 0 0 14px;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-size: 0.9rem;
      }
      .summary li {
        display: flex;
        justify-content: space-between;
        gap: 10px;
      }
      .summary li small {
        color: #94a3b8;
      }
      .delivery-box {
        background: #f7fbef;
        border: 1px solid #d9e8c8;
        border-radius: 13px;
        padding: 11px 13px;
        font-size: 0.84rem;
        margin-bottom: 14px;
      }
      .delivery-box p {
        margin: 0 0 8px;
      }
      .delivery-box .ok {
        color: #15803d;
        font-weight: 700;
      }
      .progress {
        height: 9px;
        background: #e2e8f0;
        border-radius: 999px;
        overflow: hidden;
      }
      .progress-fill {
        height: 100%;
        background: linear-gradient(90deg, #65a30d, #15803d);
        transition: width 0.3s ease;
      }
      .coupon-row {
        display: flex;
        gap: 8px;
        margin-bottom: 6px;
      }
      .coupon-row input {
        flex: 1;
        text-transform: uppercase;
      }
      .coupon-row button {
        border: 0;
        background: #65a30d;
        color: #fff;
        border-radius: 10px;
        padding: 10px 15px;
        font: inherit;
        font-weight: 700;
        cursor: pointer;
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
        margin-bottom: 12px;
      }
      .applied button {
        border: 0;
        background: none;
        color: #dc2626;
        font: inherit;
        font-weight: 700;
        cursor: pointer;
      }
      .bill div {
        display: flex;
        justify-content: space-between;
        padding: 6px 0;
        font-size: 0.92rem;
      }
      .bill .green {
        color: #15803d;
        font-weight: 700;
      }
      .bill .total {
        border-top: 1px solid #e5eadf;
        margin-top: 6px;
        padding-top: 12px;
        font-weight: 800;
        font-size: 1.05rem;
      }
      .empty {
        text-align: center;
        color: #475569;
        padding: 56px 16px;
        background: #fff;
        border: 1px solid #e5eadf;
        border-radius: 18px;
      }
      .empty-icon {
        font-size: 2.8rem;
        margin: 0;
      }
      .empty a {
        display: inline-block;
        margin-top: 12px;
        background: #14532d;
        color: #fff;
        text-decoration: none;
        border-radius: 999px;
        padding: 11px 20px;
        font-weight: 700;
      }
    `,
  ],
})
export class CheckoutComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly cart = inject(CartStore);

  readonly slots: readonly string[] = DELIVERY_SLOTS;
  readonly submitting = signal(false);
  readonly orderError = signal<string | null>(null);
  readonly couponInput = signal('');
  readonly fmt = inr;

  readonly form = this.fb.nonNullable.group({
    customerName: ['', [Validators.required]],
    customerPhone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    customerEmail: ['', [Validators.required, Validators.email]],
    addressLine: ['', [Validators.required]],
    locality: ['', [Validators.required]],
    pincode: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    deliverySlot: [DELIVERY_SLOTS[0], [Validators.required]],
  });

  showError(control: string): boolean {
    const c = this.form.get(control);
    return !!c && c.invalid && (c.touched || c.dirty);
  }

  async applyCoupon(): Promise<void> {
    const ok = await this.cart.applyCoupon(this.couponInput());
    if (ok) this.couponInput.set('');
  }

  placeOrder(): void {
    if (this.submitting() || !this.form.valid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.cart.items().length === 0) return;
    this.submitting.set(true);
    this.orderError.set(null);
    const value = this.form.getRawValue();
    this.api
      .createOrder({
        customerName: value.customerName.trim(),
        customerPhone: value.customerPhone.trim(),
        customerEmail: value.customerEmail.trim(),
        addressLine: value.addressLine.trim(),
        locality: value.locality.trim(),
        pincode: value.pincode.trim(),
        deliverySlot: value.deliverySlot,
        items: this.cart.toOrderItems(),
        ...(this.cart.couponApplied() ? { couponCode: this.cart.couponCode() } : {}),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (order) => {
          this.cart.clear();
          this.submitting.set(false);
          void this.router.navigate(['/track', order.orderNumber]);
        },
        error: (err: unknown) => {
          this.orderError.set(apiErrorMessage(err, 'Could not place your order. Please try again.'));
          this.submitting.set(false);
        },
      });
  }
}
