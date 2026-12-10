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
        color: var(--bb-green-900);
        margin: 0 0 16px;
        letter-spacing: -0.03em;
      }
      .lookup {
        display: flex;
        gap: 10px;
        margin-bottom: 18px;
      }
      .lookup input {
        flex: 1;
        font: inherit;
        padding: 14px 16px;
        border: 1px solid var(--glass-border-strong);
        border-radius: var(--radius-pill);
        background: var(--glass-bg);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
        text-transform: uppercase;
        transition:
          border-color 0.18s ease,
          box-shadow 0.18s ease;
      }
      .lookup input:focus {
        border-color: rgba(21, 128, 61, 0.5);
        box-shadow: var(--focus-ring);
        outline: none;
      }
      .lookup button {
        border: 0;
        background: var(--bb-green-900);
        color: #fff;
        border-radius: var(--radius-pill);
        padding: 13px 24px;
        font: inherit;
        font-weight: 800;
        cursor: pointer;
        box-shadow:
          0 8px 20px rgba(20, 83, 45, 0.25),
          inset 0 1px 0 rgba(255, 255, 255, 0.22);
        transition:
          transform 0.18s var(--ease-apple),
          filter 0.18s ease,
          opacity 0.18s ease;
      }
      .lookup button:not(:disabled):hover {
        filter: brightness(1.08);
      }
      .lookup button:not(:disabled):active {
        transform: scale(0.97);
      }
      .lookup button:disabled {
        opacity: 0.55;
      }
      .error {
        color: #b91c1c;
        background: rgba(254, 242, 242, 0.82);
        border: 1px solid rgba(220, 38, 38, 0.22);
        border-radius: 16px;
        padding: 13px 15px;
      }
      .hint {
        color: #64748b;
        text-align: center;
        padding: 26px;
        background: var(--glass-bg-soft);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        border: 1px solid var(--glass-border);
        border-radius: var(--radius-card);
        box-shadow: var(--glass-shadow-sm);
      }
      .card {
        background: var(--glass-bg);
        -webkit-backdrop-filter: var(--glass-blur);
        backdrop-filter: var(--glass-blur);
        border: 1px solid var(--glass-border-light);
        border-radius: var(--radius-panel);
        padding: 24px;
        box-shadow: var(--glass-shadow);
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
        background: rgba(220, 252, 231, 0.85);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        border: 1px solid rgba(21, 128, 61, 0.28);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
        color: #166534;
        border-radius: var(--radius-pill);
        padding: 8px 16px;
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
        width: 36px;
        height: 36px;
        border-radius: var(--radius-pill);
        display: grid;
        place-items: center;
        background: rgba(226, 232, 240, 0.75);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        border: 1px solid var(--glass-border);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
        color: #64748b;
        font-weight: 800;
      }
      .steps li.done {
        color: #166534;
      }
      .steps li.done .dot {
        background: #15803d;
        border-color: transparent;
        color: #fff;
        box-shadow:
          0 6px 16px rgba(21, 128, 61, 0.28),
          inset 0 1px 0 rgba(255, 255, 255, 0.3);
      }
      .steps li.current .dot {
        box-shadow:
          0 0 0 5px rgba(187, 247, 208, 0.75),
          0 6px 16px rgba(21, 128, 61, 0.28);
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
        border-bottom: 1px solid var(--glass-border);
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
        border-top: 1px solid var(--glass-border);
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
        border-top: 1px solid var(--glass-border);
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
