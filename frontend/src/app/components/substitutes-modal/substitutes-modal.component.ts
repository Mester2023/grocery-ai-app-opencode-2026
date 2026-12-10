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
        background: var(--glass-dim);
        -webkit-backdrop-filter: blur(18px) saturate(1.7);
        backdrop-filter: blur(18px) saturate(1.7);
        z-index: 60;
      }
      .modal {
        position: fixed;
        inset: 50% auto auto 50%;
        transform: translate(-50%, -50%);
        width: min(620px, calc(100vw - 24px));
        max-height: calc(100dvh - 40px);
        overflow-y: auto;
        background: linear-gradient(
          160deg,
          rgba(220, 252, 231, 0.66),
          rgba(255, 255, 255, 0.68) 52%,
          rgba(254, 249, 195, 0.6)
        );
        -webkit-backdrop-filter: var(--glass-blur-strong);
        backdrop-filter: var(--glass-blur-strong);
        border: 1px solid var(--glass-border-light);
        border-radius: var(--radius-panel);
        z-index: 61;
        padding: 24px;
        box-shadow: var(--glass-shadow-lg);
        animation: pop-in 0.28s var(--ease-apple);
      }
      @keyframes pop-in {
        from {
          transform: translate(-50%, -48%) scale(0.97);
          opacity: 0.4;
        }
        to {
          transform: translate(-50%, -50%) scale(1);
          opacity: 1;
        }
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
        letter-spacing: -0.02em;
      }
      .modal-head p {
        margin: 4px 0 0;
        color: #64748b;
        font-size: 0.88rem;
      }
      .icon-btn {
        border: 1px solid var(--glass-border);
        background: var(--glass-bg-soft);
        width: 36px;
        height: 36px;
        border-radius: var(--radius-pill);
        cursor: pointer;
        flex-shrink: 0;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
        transition: transform 0.15s var(--ease-apple);
      }
      .icon-btn:active {
        transform: scale(0.92);
      }
      .state {
        color: #475569;
        padding: 18px 0;
        text-align: center;
      }
      .error {
        color: #b91c1c;
        background: rgba(254, 242, 242, 0.82);
        border: 1px solid rgba(220, 38, 38, 0.22);
        border-radius: 14px;
        padding: 11px 13px;
        font-size: 0.88rem;
      }
      .original {
        margin-top: 14px;
        display: flex;
        flex-direction: column;
        gap: 3px;
        background: rgba(254, 242, 242, 0.7);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        border: 1px solid rgba(220, 38, 38, 0.22);
        border-radius: 16px;
        padding: 13px 15px;
        font-size: 0.88rem;
        color: #7f1d1d;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7);
      }
      .source {
        align-self: flex-start;
        background: rgba(237, 233, 254, 0.8);
        border: 1px solid rgba(139, 92, 246, 0.3);
        color: #5b21b6;
        border-radius: var(--radius-pill);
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
        background: var(--glass-bg-soft);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        border: 1px solid var(--glass-border);
        border-radius: 18px;
        padding: 13px 15px;
        box-shadow: var(--glass-shadow-sm);
        transition:
          transform 0.18s var(--ease-apple),
          background-color 0.18s ease;
      }
      .list li:hover {
        background: var(--glass-bg-strong);
        transform: translateY(-1px);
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
        background: rgba(220, 252, 231, 0.85);
        border: 1px solid rgba(21, 128, 61, 0.25);
        color: #166534;
        border-radius: var(--radius-pill);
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
        background: rgba(255, 255, 255, 0.7);
        color: #15803d;
        border-radius: var(--radius-pill);
        padding: 8px 16px;
        font: inherit;
        font-weight: 800;
        cursor: pointer;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.85);
        transition:
          transform 0.15s var(--ease-apple),
          background-color 0.15s ease,
          color 0.15s ease;
      }
      .sub-side button:hover {
        background: #15803d;
        color: #fff;
      }
      .sub-side button:active {
        transform: scale(0.95);
      }
      @media (max-width: 640px) {
        .modal {
          padding: 18px 16px;
          border-radius: 20px;
        }
        .list li {
          flex-direction: column;
        }
        .sub-side {
          flex-direction: row;
          align-items: center;
          flex-wrap: wrap;
        }
        .sub-side button {
          margin-left: auto;
        }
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
