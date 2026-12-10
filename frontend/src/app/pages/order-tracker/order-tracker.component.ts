import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { inr } from '../../core/format';
import { Order } from '../../models/catalog.model';
import { ApiService, apiErrorMessage } from '../../services/api.service';

export const ORDER_STEPS = ['Confirmed', 'Packed', 'Out for Delivery', 'Delivered'] as const;

@Component({
  selector: 'app-order-tracker',
  imports: [FormsModule, RouterLink, DatePipe],
  template: `
    <main class="wrap">
      <h1>Track your order 🚚</h1>

      <form class="lookup" (ngSubmit)="lookup()">
        <input
          type="text"
          name="orderNumberInput"
          [ngModel]="orderNumberInput()"
          (ngModelChange)="orderNumberInput.set($event)"
          placeholder="Order number, e.g. BB-2026-1042"
          aria-label="Order number"
        />
        <button type="submit" [disabled]="loading() || !orderNumberInput().trim()">
          {{ loading() ? 'Tracking…' : 'Track' }}
        </button>
      </form>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      @if (order(); as o) {
        <section class="card">
          <div class="card-head">
            <div>
              <h2>{{ o.orderNumber }}</h2>
              <p class="meta">
                Placed {{ o.createdAt | date }} · Slot: <strong>{{ o.deliverySlot }}</strong>
              </p>
            </div>
            <span class="status">{{ o.status }}</span>
          </div>

          <ol class="steps">
            @for (step of steps; track step; let i = $index) {
              <li [class.done]="i <= stepIndex()" [class.current]="i === stepIndex()">
                <span class="dot">{{ i < stepIndex() ? '✓' : i + 1 }}</span>
                <span>{{ step }}</span>
              </li>
            }
          </ol>

          <p class="meta">
            {{ o.customerName }} · {{ o.customerPhone }}<br />
            {{ o.addressLine }}, {{ o.locality }} — {{ o.pincode }}
          </p>

          <table>
            <thead>
              <tr><th>Item</th><th>Pack</th><th>Qty</th><th>Unit</th><th>Amount</th></tr>
            </thead>
            <tbody>
              @for (item of o.items; track item.id) {
                <tr>
                  <td>{{ item.productNameSnapshot }}</td>
                  <td>{{ item.packSizeSnapshot }}</td>
                  <td>{{ item.quantity }}</td>
                  <td>{{ fmt(item.unitPriceInr) }}</td>
                  <td>{{ fmt(item.unitPriceInr * item.quantity) }}</td>
                </tr>
              }
            </tbody>
          </table>

          <div class="bill">
            <div><span>Subtotal</span><span>{{ fmt(o.subtotalInr) }}</span></div>
            @if (o.discountInr > 0) {
              <div class="green">
                <span>Discount{{ o.couponCode ? ' (' + o.couponCode + ')' : '' }}</span>
                <span>− {{ fmt(o.discountInr) }}</span>
              </div>
            }
            <div><span>Delivery fee</span><span>{{ fmt(o.deliveryFeeInr) }}</span></div>
            <div class="total"><span>Total paid</span><span>{{ fmt(o.totalInr) }}</span></div>
          </div>

          <a class="home-link" routerLink="/">← Continue shopping</a>
        </section>
      } @else if (!loading()) {
        <p class="hint">Enter an order number from your checkout confirmation to see live status &amp; receipt.</p>
      }
    </main>
  `,
  styles: [
    `
      .wrap {
        max-width: 860px;
        margin: 0 auto;
        padding: 24px 16px 56px;
      }
      h1 {
        color: #14532d;
        margin: 0 0 16px;
      }
      .lookup {
        display: flex;
        gap: 10px;
        margin-bottom: 18px;
      }
      .lookup input {
        flex: 1;
        font: inherit;
        padding: 13px 15px;
        border: 1.5px solid #cbd5c0;
        border-radius: 13px;
        text-transform: uppercase;
      }
      .lookup button {
        border: 0;
        background: #14532d;
        color: #fff;
        border-radius: 13px;
        padding: 13px 22px;
        font: inherit;
        font-weight: 800;
        cursor: pointer;
      }
      .lookup button:disabled {
        opacity: 0.55;
      }
      .error {
        color: #b91c1c;
        background: #fef2f2;
        border: 1px solid #fecaca;
        border-radius: 12px;
        padding: 12px 14px;
      }
      .hint {
        color: #64748b;
        text-align: center;
        padding: 24px;
      }
      .card {
        background: #fff;
        border: 1px solid #e5eadf;
        border-radius: 18px;
        padding: 22px;
      }
      .card-head {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
        flex-wrap: wrap;
      }
      .card-head h2 {
        margin: 0;
        letter-spacing: 0.02em;
      }
      .meta {
        color: #64748b;
        font-size: 0.88rem;
        margin: 6px 0;
      }
      .status {
        background: #dcfce7;
        color: #166534;
        border-radius: 999px;
        padding: 7px 15px;
        font-weight: 800;
        font-size: 0.85rem;
      }
      .steps {
        list-style: none;
        display: flex;
        justify-content: space-between;
        gap: 8px;
        padding: 20px 4px 8px;
        margin: 0;
      }
      .steps li {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 7px;
        flex: 1;
        text-align: center;
        font-size: 0.78rem;
        color: #94a3b8;
        font-weight: 600;
      }
      .steps .dot {
        width: 34px;
        height: 34px;
        border-radius: 999px;
        display: grid;
        place-items: center;
        background: #e2e8f0;
        color: #64748b;
        font-weight: 800;
      }
      .steps li.done {
        color: #166534;
      }
      .steps li.done .dot {
        background: #15803d;
        color: #fff;
      }
      .steps li.current .dot {
        box-shadow: 0 0 0 4px #bbf7d0;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 16px;
        font-size: 0.9rem;
      }
      th,
      td {
        text-align: left;
        padding: 9px 8px;
        border-bottom: 1px solid #eef2e8;
      }
      th {
        color: #64748b;
        font-size: 0.78rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      td:last-child,
      th:last-child {
        text-align: right;
      }
      .bill {
        margin-top: 14px;
        border-top: 1px dashed #dbe5d2;
        padding-top: 10px;
      }
      .bill div {
        display: flex;
        justify-content: space-between;
        padding: 5px 0;
        font-size: 0.92rem;
      }
      .bill .green {
        color: #15803d;
        font-weight: 700;
      }
      .bill .total {
        font-weight: 800;
        font-size: 1.05rem;
        border-top: 1px solid #e5eadf;
        margin-top: 6px;
        padding-top: 10px;
      }
      .home-link {
        display: inline-block;
        margin-top: 16px;
        color: #14532d;
        font-weight: 700;
        text-decoration: none;
      }
    `,
  ],
})
export class OrderTrackerComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly steps: readonly string[] = ORDER_STEPS;
  readonly orderNumberInput = signal('');
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly order = signal<Order | null>(null);
  readonly fmt = inr;

  readonly stepIndex = signal(0);

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const orderNumber = params.get('orderNumber')?.trim();
      if (orderNumber) {
        this.orderNumberInput.set(orderNumber);
        this.fetch(orderNumber);
      }
    });
  }

  lookup(): void {
    const value = this.orderNumberInput().trim().toUpperCase();
    if (!value) return;
    this.orderNumberInput.set(value);
    this.fetch(value);
  }

  private fetch(orderNumber: string): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .getOrder(orderNumber)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (order) => {
          this.order.set(order);
          const idx = ORDER_STEPS.indexOf(order.status as (typeof ORDER_STEPS)[number]);
          this.stepIndex.set(idx >= 0 ? idx : 0);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.order.set(null);
          this.error.set(apiErrorMessage(err, 'Order not found. Check the order number and try again.'));
          this.loading.set(false);
        },
      });
  }
}
