import { Component, DestroyRef, inject, input, OnChanges, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { discountPct, inr } from '../../core/format';
import { SubstituteItem, SubstitutesResult } from '../../models/catalog.model';
import { ApiService, apiErrorMessage } from '../../services/api.service';
import { CartStore } from '../../store/cart.store';

@Component({
  selector: 'app-substitutes-modal',
  template: `
    @if (variantId() !== null) {
      <div class="backdrop" (click)="close()" aria-hidden="true"></div>
      <div class="modal" role="dialog" aria-modal="true" aria-label="AI substitutes">
        <div class="modal-head">
          <div>
            <h2>✨ AI substitutes</h2>
            <p>In-stock alternatives ranked for the out-of-stock pack you picked.</p>
          </div>
          <button type="button" class="icon-btn" (click)="close()" aria-label="Close">✕</button>
        </div>

        @if (loading()) {
          <p class="state">Finding substitutes…</p>
        } @else if (error()) {
          <p class="error">{{ error() }}</p>
        } @else if (result(); as res) {
          <div class="original">
            <strong>{{ res.productName }} · {{ res.packSize }}</strong>
            <span>{{ res.sku }} · {{ fmt(res.sellingPriceInr) }} · Out of stock</span>
            <span class="source">{{ res.source === 'llm' ? 'AI · LLM' : 'AI · offline ranking' }}</span>
          </div>

          @if (res.substitutes.length === 0) {
            <p class="state">No in-stock substitutes available right now.</p>
          } @else {
            <ul class="list">
              @for (sub of res.substitutes; track sub.variantId) {
                <li>
                  <div class="sub-info">
                    <strong>
                      {{ sub.productName }} · {{ sub.packSize }}
                      @if (sub.sameProduct) {
                        <span class="tag">Same product</span>
                      }
                    </strong>
                    <span>{{ sub.brand }} · {{ sub.sku }} · {{ sub.categoryName }}</span>
                    <em>{{ sub.reason }}</em>
                    <span class="stock">{{ sub.stockQuantity }} in stock</span>
                  </div>
                  <div class="sub-side">
                    <span class="price">{{ fmt(sub.sellingPriceInr) }}</span>
                    @if (pct(sub) > 0) {
                      <span class="off">{{ pct(sub) }}% OFF</span>
                    } @else if (sub.mrpInr > sub.sellingPriceInr) {
                      <span class="mrp">MRP {{ fmt(sub.mrpInr) }}</span>
                    }
                    <button type="button" (click)="add(sub)">Add +</button>
                  </div>
                </li>
              }
            </ul>
          }
        }
      </div>
    }
  `,
  styles: [
    `
      .backdrop {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.5);
        z-index: 60;
      }
      .modal {
        position: fixed;
        inset: 50% auto auto 50%;
        transform: translate(-50%, -50%);
        width: min(620px, calc(100vw - 24px));
        max-height: calc(100dvh - 40px);
        overflow-y: auto;
        background: #fff;
        border-radius: 20px;
        z-index: 61;
        padding: 22px;
        box-shadow: 0 24px 60px rgba(15, 23, 42, 0.3);
      }
      .modal-head {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        align-items: flex-start;
      }
      .modal-head h2 {
        margin: 0;
        font-size: 1.3rem;
      }
      .modal-head p {
        margin: 4px 0 0;
        color: #64748b;
        font-size: 0.88rem;
      }
      .icon-btn {
        border: 0;
        background: #f1f5ef;
        width: 36px;
        height: 36px;
        border-radius: 999px;
        cursor: pointer;
        flex-shrink: 0;
      }
      .state {
        color: #475569;
        padding: 18px 0;
        text-align: center;
      }
      .error {
        color: #b91c1c;
        background: #fef2f2;
        border: 1px solid #fecaca;
        border-radius: 10px;
        padding: 10px 12px;
        font-size: 0.88rem;
      }
      .original {
        margin-top: 14px;
        display: flex;
        flex-direction: column;
        gap: 3px;
        background: #fef2f2;
        border: 1px solid #fecaca;
        border-radius: 12px;
        padding: 12px 14px;
        font-size: 0.88rem;
        color: #7f1d1d;
      }
      .source {
        align-self: flex-start;
        background: #ede9fe;
        color: #5b21b6;
        border-radius: 999px;
        padding: 2px 9px;
        font-size: 0.7rem;
        font-weight: 800;
      }
      .list {
        list-style: none;
        margin: 14px 0 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .list li {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        border: 1px solid #e5eadf;
        border-radius: 14px;
        padding: 12px 14px;
      }
      .sub-info {
        display: flex;
        flex-direction: column;
        gap: 3px;
        font-size: 0.84rem;
        color: #475569;
      }
      .sub-info em {
        color: #334155;
      }
      .tag {
        background: #dcfce7;
        color: #166534;
        border-radius: 999px;
        padding: 2px 8px;
        font-size: 0.68rem;
        font-weight: 800;
        margin-left: 6px;
        vertical-align: middle;
      }
      .stock {
        font-size: 0.74rem;
        color: #15803d;
        font-weight: 700;
      }
      .sub-side {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 4px;
        white-space: nowrap;
      }
      .price {
        font-weight: 800;
        color: #14532d;
      }
      .off {
        color: #dc2626;
        font-size: 0.74rem;
        font-weight: 800;
      }
      .mrp {
        color: #94a3b8;
        font-size: 0.74rem;
        text-decoration: line-through;
      }
      .sub-side button {
        border: 1.5px solid #15803d;
        background: #fff;
        color: #15803d;
        border-radius: 9px;
        padding: 7px 14px;
        font: inherit;
        font-weight: 800;
        cursor: pointer;
      }
    `,
  ],
})
export class SubstitutesModalComponent implements OnChanges {
  private readonly api = inject(ApiService);
  private readonly cart = inject(CartStore);
  private readonly destroyRef = inject(DestroyRef);

  readonly variantId = input<number | null>(null);
  readonly closed = output<void>();

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly result = signal<SubstitutesResult | null>(null);
  readonly fmt = inr;

  ngOnChanges(): void {
    const id = this.variantId();
    if (id === null) {
      this.result.set(null);
      this.error.set(null);
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.api
      .substitutes(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.result.set(res);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.result.set(null);
          this.error.set(apiErrorMessage(err, 'Could not load substitutes.'));
          this.loading.set(false);
        },
      });
  }

  pct(sub: SubstituteItem): number {
    return discountPct(sub.mrpInr, sub.sellingPriceInr);
  }

  add(sub: SubstituteItem): void {
    this.cart.addLine({
      variantId: sub.variantId,
      productId: sub.productId,
      productName: sub.productName,
      brand: sub.brand,
      packSize: sub.packSize,
      sku: sub.sku,
      mrpInr: sub.mrpInr,
      sellingPriceInr: sub.sellingPriceInr,
      stockQuantity: sub.stockQuantity,
      quantity: 1,
    });
    this.close();
    this.cart.openDrawer();
  }

  close(): void {
    this.closed.emit();
  }
}
