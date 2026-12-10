import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { inr } from '../../core/format';
import { RecipeToCartResult } from '../../models/catalog.model';
import { ApiService, apiErrorMessage } from '../../services/api.service';
import { CartStore } from '../../store/cart.store';

const QUICK_PROMPTS = ['Masala Dosa & Sambar for 4', 'Dal Tadka for 2', 'Aloo Paratha for 4'];

@Component({
  selector: 'app-ai-recipe-modal',
  imports: [FormsModule],
  template: `
    @if (open()) {
      <div class="backdrop" (click)="close()" aria-hidden="true"></div>
      <div class="modal" role="dialog" aria-modal="true" aria-label="AI Recipe to Cart">
        <div class="modal-head">
          <div>
            <h2>✨ AI Recipe-to-Cart</h2>
            <p>Describe a dish — we map it to in-stock packs with quantities.</p>
          </div>
          <button type="button" class="icon-btn" (click)="close()" aria-label="Close">✕</button>
        </div>

        <label class="label" for="recipe-text">Your recipe</label>
        <textarea
          id="recipe-text"
          rows="3"
          [ngModel]="recipeText()"
          (ngModelChange)="recipeText.set($event)"
          placeholder='e.g. "Masala Dosa & Sambar for 4" — Hindi words like aloo, haldi, dahi work too'
        ></textarea>

        <div class="row">
          <label class="label" for="servings">Servings (1–20)</label>
          <input
            id="servings"
            type="number"
            min="1"
            max="20"
            [ngModel]="servings()"
            (ngModelChange)="servings.set($event)"
          />
        </div>

        <div class="chips">
          @for (prompt of quickPrompts; track prompt) {
            <button type="button" class="chip" (click)="recipeText.set(prompt)">{{ prompt }}</button>
          }
        </div>

        <button type="button" class="primary" [disabled]="loading() || !recipeText().trim()" (click)="generate()">
          {{ loading() ? 'Reading recipe…' : '✨ Build my cart' }}
        </button>

        @if (error()) {
          <p class="error">{{ error() }}</p>
        }

        @if (result(); as res) {
          <section class="result">
            <div class="result-head">
              <h3>{{ res.recipe }}</h3>
              <span class="source">{{ res.source === 'llm' ? 'AI · LLM' : 'AI · offline keyword engine' }}</span>
            </div>
            <p class="meta">For {{ res.servings }} servings · Total {{ fmt(res.totalInr) }}</p>
            @if (res.notes) {
              <p class="notes">{{ res.notes }}</p>
            }

            @if (res.items.length === 0) {
              <p class="empty">No matching in-stock items found. Try naming ingredients (aloo, tomato, rice…).</p>
            } @else {
              <ul class="items">
                @for (item of res.items; track item.variantId) {
                  <li>
                    <div>
                      <strong>{{ item.productName }}</strong>
                      <span>{{ item.brand }} · {{ item.packSize }} · {{ item.sku }}</span>
                      <em>{{ item.reason }}</em>
                    </div>
                    <div class="item-side">
                      <span class="qty">× {{ item.quantity }}</span>
                      <span>{{ fmt(item.unitPriceInr * item.quantity) }}</span>
                      <button type="button" (click)="addItem(item.variantId)">Add</button>
                    </div>
                  </li>
                }
              </ul>
              <button type="button" class="add-all" (click)="addAll()">Add all to cart · {{ fmt(res.totalInr) }}</button>
            }

            @if (res.unmatchedIngredients.length > 0) {
              <p class="unmatched">
                Not in stock / not found: {{ res.unmatchedIngredients.join(', ') }}
              </p>
            }
          </section>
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
        /* Was blur(8px) saturate(1.25) — barely perceptible. Now the page
           behind either AI modal frosts heavily and saturates. */
        -webkit-backdrop-filter: blur(18px) saturate(1.7);
        backdrop-filter: blur(18px) saturate(1.7);
        z-index: 60;
      }
      .modal {
        position: fixed;
        inset: 50% auto auto 50%;
        transform: translate(-50%, -50%);
        width: min(640px, calc(100vw - 24px));
        max-height: calc(100dvh - 40px);
        overflow-y: auto;
        background: linear-gradient(
          160deg,
          rgba(237, 233, 254, 0.68),
          rgba(255, 255, 255, 0.68) 52%,
          rgba(220, 252, 231, 0.62)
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
      .label {
        display: block;
        font-size: 0.8rem;
        font-weight: 700;
        color: #475569;
        margin: 14px 0 6px;
      }
      textarea,
      input[type='number'] {
        width: 100%;
        font: inherit;
        padding: 12px 13px;
        border: 1px solid var(--glass-border-strong);
        border-radius: 14px;
        background: var(--glass-bg-soft);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
        box-sizing: border-box;
        transition:
          border-color 0.18s ease,
          box-shadow 0.18s ease;
      }
      textarea:focus,
      input[type='number']:focus {
        border-color: rgba(124, 58, 237, 0.45);
        box-shadow: var(--focus-ring);
        outline: none;
      }
      .row {
        max-width: 180px;
      }
      .chips {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        margin: 12px 0;
      }
      .chip {
        border: 1px solid rgba(139, 92, 246, 0.35);
        background: rgba(245, 243, 255, 0.72);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        color: #5b21b6;
        border-radius: var(--radius-pill);
        padding: 8px 13px;
        font: inherit;
        font-size: 0.8rem;
        font-weight: 600;
        cursor: pointer;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.75);
        transition:
          transform 0.15s var(--ease-apple),
          background-color 0.15s ease;
      }
      .chip:hover {
        background: rgba(237, 233, 254, 0.9);
        transform: translateY(-1px);
      }
      .chip:active {
        transform: scale(0.97);
      }
      .primary,
      .add-all {
        width: 100%;
        border: 0;
        border-radius: var(--radius-pill);
        padding: 14px 18px;
        font: inherit;
        font-weight: 800;
        cursor: pointer;
        color: #fff;
        background: linear-gradient(135deg, rgba(124, 58, 237, 0.94), rgba(37, 99, 235, 0.94));
        box-shadow:
          0 8px 22px rgba(99, 60, 200, 0.25),
          inset 0 1px 0 rgba(255, 255, 255, 0.35);
        transition:
          transform 0.18s var(--ease-apple),
          filter 0.18s ease,
          opacity 0.18s ease;
      }
      .primary:not(:disabled):hover,
      .add-all:hover {
        filter: brightness(1.06);
      }
      .primary:not(:disabled):active,
      .add-all:active {
        transform: scale(0.98);
      }
      .primary:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }
      .error {
        color: #b91c1c;
        background: rgba(254, 242, 242, 0.82);
        border: 1px solid rgba(220, 38, 38, 0.22);
        border-radius: 14px;
        padding: 11px 13px;
        font-size: 0.88rem;
      }
      .result {
        margin-top: 18px;
        border-top: 1px solid var(--glass-border);
        padding-top: 14px;
      }
      .result-head {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }
      .result-head h3 {
        margin: 0;
        font-size: 1.05rem;
      }
      .source {
        background: rgba(237, 233, 254, 0.8);
        border: 1px solid rgba(139, 92, 246, 0.3);
        color: #5b21b6;
        border-radius: var(--radius-pill);
        padding: 3px 10px;
        font-size: 0.72rem;
        font-weight: 800;
      }
      .meta {
        color: #475569;
        font-size: 0.86rem;
        margin: 6px 0;
      }
      .notes {
        font-size: 0.84rem;
        color: #475569;
      }
      .items {
        list-style: none;
        margin: 10px 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .items li {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        background: var(--glass-bg-soft);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        border: 1px solid var(--glass-border);
        border-radius: 16px;
        padding: 12px 13px;
        font-size: 0.86rem;
        box-shadow: var(--glass-shadow-sm);
      }
      .items li div:first-child {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .items span,
      .items em {
        color: #64748b;
        font-size: 0.78rem;
      }
      .item-side {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 4px;
        font-weight: 700;
        white-space: nowrap;
      }
      .item-side button {
        border: 1.5px solid #15803d;
        background: rgba(255, 255, 255, 0.7);
        color: #15803d;
        border-radius: var(--radius-pill);
        padding: 6px 14px;
        font: inherit;
        font-weight: 800;
        cursor: pointer;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.85);
        transition:
          transform 0.15s var(--ease-apple),
          background-color 0.15s ease,
          color 0.15s ease;
      }
      .item-side button:hover {
        background: #15803d;
        color: #fff;
      }
      .item-side button:active {
        transform: scale(0.95);
      }
      .empty {
        color: #64748b;
        font-size: 0.9rem;
      }
      .unmatched {
        font-size: 0.82rem;
        color: #9a3412;
        background: rgba(255, 247, 237, 0.82);
        border: 1px solid rgba(154, 52, 18, 0.18);
        border-radius: 14px;
        padding: 10px 13px;
      }
      @media (max-width: 640px) {
        .modal {
          padding: 18px 16px;
          border-radius: 20px;
        }
        .items li {
          flex-direction: column;
        }
        .item-side {
          flex-direction: row;
          align-items: center;
        }
        .item-side button {
          margin-left: auto;
        }
      }
    `,
  ],
})
export class AiRecipeModalComponent {
  private readonly api = inject(ApiService);
  private readonly cart = inject(CartStore);
  private readonly destroyRef = inject(DestroyRef);

  readonly open = input(false);
  readonly closed = output<void>();

  readonly quickPrompts = QUICK_PROMPTS;
  readonly recipeText = signal('');
  readonly servings = signal<number | null>(4);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly result = signal<RecipeToCartResult | null>(null);
  readonly fmt = inr;

  close(): void {
    this.closed.emit();
  }

  generate(): void {
    const recipe = this.recipeText().trim();
    if (!recipe || this.loading()) return;
    this.loading.set(true);
    this.error.set(null);
    const servings = this.servings();
    this.api
      .recipeToCart(recipe, servings !== null && servings >= 1 && servings <= 20 ? servings : undefined)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.result.set(res);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.result.set(null);
          this.error.set(apiErrorMessage(err, 'AI recipe request failed. Please try again.'));
          this.loading.set(false);
        },
      });
  }

  addItem(variantId: number): void {
    const item = this.result()?.items.find((i) => i.variantId === variantId);
    if (!item) return;
    this.cart.addLine({
      variantId: item.variantId,
      productId: item.productId,
      productName: item.productName,
      brand: item.brand,
      packSize: item.packSize,
      sku: item.sku,
      mrpInr: item.mrpInr,
      sellingPriceInr: item.unitPriceInr,
      stockQuantity: item.stockQuantity,
      quantity: item.quantity,
    });
  }

  addAll(): void {
    for (const item of this.result()?.items ?? []) this.addItem(item.variantId);
    this.closed.emit();
    this.cart.openDrawer();
  }
}
