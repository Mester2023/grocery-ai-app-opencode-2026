import { Component, computed, inject, input, output, signal } from '@angular/core';
import { categoryIcon, discountPct, inr } from '../../core/format';
import { Product, ProductVariant } from '../../models/catalog.model';
import { CartStore } from '../../store/cart.store';

@Component({
  selector: 'app-product-card',
  template: `
    @if (selectedVariant(); as variant) {
      <article class="card" [class.oos]="variant.stockQuantity === 0">
        <div class="visual">
          @if (product().imageUrl) {
            <img [src]="product().imageUrl" [alt]="product().name" loading="lazy" />
          } @else {
            <span class="emoji" aria-hidden="true">{{ icon() }}</span>
          }
          @if (pct() > 0 && variant.stockQuantity > 0) {
            <span class="off-badge">{{ pct() }}% OFF</span>
          }
          <span class="diet-dot" [class.nonveg]="product().dietaryType === 'NON_VEG'" title="Dietary type">
            {{ product().dietaryType === 'NON_VEG' ? 'NON-VEG' : 'VEG' }}
          </span>
        </div>

        <div class="body">
          <div class="meta">
            <span class="brand">{{ product().brand }}</span>
            @if (product().isOrganic === 1) {
              <span class="tag organic">Organic</span>
            }
            <span class="tag" [class.low]="variant.stockQuantity > 0 && variant.stockQuantity <= 5" [class.out]="variant.stockQuantity === 0">
              {{ stockLabel() }}
            </span>
          </div>
          <h3 class="name">{{ product().name }}</h3>
          @if (product().description) {
            <p class="desc">{{ product().description }}</p>
          }
          <p class="sku">{{ variant.sku }}</p>

          <label class="pack-label" [attr.for]="'pack-' + product().id">Pack size</label>
          <select
            class="pack-select"
            [id]="'pack-' + product().id"
            (change)="onPackChange($event)"
            aria-label="Select pack size"
          >
            @for (v of product().variants; track v.id) {
              <option [value]="v.id" [selected]="v.id === variant.id">
                {{ v.packSize }} — {{ fmt(v.sellingPriceInr) }}{{ v.stockQuantity === 0 ? ' (Out of stock)' : '' }}
              </option>
            }
          </select>

          <div class="price-row">
            <span class="price">{{ fmt(variant.sellingPriceInr) }}</span>
            @if (variant.mrpInr > variant.sellingPriceInr) {
              <span class="mrp">MRP {{ fmt(variant.mrpInr) }}</span>
              <span class="save">Save {{ fmt(variant.mrpInr - variant.sellingPriceInr) }}</span>
            }
          </div>

          @if (variant.stockQuantity === 0) {
            <button type="button" class="sub-btn" (click)="substitutesRequested.emit(variant.id)">
              ✨ Find AI substitutes
            </button>
          } @else if (cartQty() > 0) {
            <div class="stepper" aria-label="Quantity in cart">
              <button type="button" (click)="cart.decrement(variant.id)" aria-label="Decrease quantity">−</button>
              <span>{{ cartQty() }} in cart</span>
              <button type="button" (click)="cart.increment(variant.id)" aria-label="Increase quantity">+</button>
            </div>
          } @else {
            <button type="button" class="add-btn" (click)="addToCart(product(), variant)">ADD +</button>
          }
        </div>
      </article>
    }
  `,
  styles: [
    `
      .card {
        /* Clearly translucent so the saturated orbs behind the grid blur
           through every card (single blur per card only — no nested blur
           on the small controls inside, as before). */
        background: var(--glass-bg);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        border: 1px solid var(--glass-border-light);
        border-radius: var(--radius-card);
        overflow: hidden;
        display: flex;
        flex-direction: column;
        box-shadow: var(--glass-shadow-sm);
        transition:
          transform 0.25s var(--ease-apple),
          box-shadow 0.25s var(--ease-apple),
          background-color 0.25s ease;
      }
      .card:hover {
        transform: translateY(-3px);
        background: var(--glass-bg-strong);
        box-shadow: var(--glass-shadow);
      }
      .card.oos {
        opacity: 0.82;
      }
      .visual {
        position: relative;
        height: 120px;
        display: grid;
        place-items: center;
        background: linear-gradient(
          150deg,
          rgba(134, 239, 172, 0.62),
          rgba(254, 249, 195, 0.55) 58%,
          rgba(255, 255, 255, 0.45)
        );
        box-shadow:
          inset 0 -1px 0 var(--glass-border-light),
          inset 0 1px 0 rgba(255, 255, 255, 0.75);
      }
      .visual img {
        max-height: 100%;
        object-fit: contain;
      }
      .emoji {
        font-size: 3.4rem;
      }
      .off-badge {
        position: absolute;
        top: 10px;
        left: 10px;
        background: rgba(220, 38, 38, 0.92);
        -webkit-backdrop-filter: blur(6px) saturate(1.3);
        backdrop-filter: blur(6px) saturate(1.3);
        color: #fff;
        font-size: 0.72rem;
        font-weight: 800;
        border: 1px solid rgba(255, 255, 255, 0.45);
        border-radius: var(--radius-pill);
        padding: 4px 9px;
        box-shadow:
          0 4px 12px rgba(220, 38, 38, 0.28),
          inset 0 1px 0 rgba(255, 255, 255, 0.35);
      }
      .diet-dot {
        position: absolute;
        top: 10px;
        right: 10px;
        font-size: 0.62rem;
        font-weight: 800;
        color: #15803d;
        border: 1.5px solid #15803d;
        border-radius: 6px;
        padding: 2px 5px;
        background: rgba(255, 255, 255, 0.82);
        -webkit-backdrop-filter: blur(6px) saturate(1.3);
        backdrop-filter: blur(6px) saturate(1.3);
      }
      .diet-dot.nonveg {
        color: #b91c1c;
        border-color: #b91c1c;
      }
      .body {
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 6px;
        flex: 1;
      }
      .meta {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        font-size: 0.72rem;
      }
      .brand {
        font-weight: 700;
        color: #64748b;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .tag {
        background: rgba(238, 246, 230, 0.78);
        border: 1px solid rgba(101, 163, 13, 0.22);
        color: #3f6212;
        border-radius: var(--radius-pill);
        padding: 2px 8px;
        font-weight: 700;
      }
      .tag.organic {
        background: rgba(254, 249, 195, 0.8);
        border-color: rgba(161, 98, 7, 0.22);
        color: #854d0e;
      }
      .tag.low {
        background: rgba(255, 237, 213, 0.85);
        border-color: rgba(154, 52, 18, 0.22);
        color: #9a3412;
      }
      .tag.out {
        background: rgba(254, 226, 226, 0.85);
        border-color: rgba(153, 27, 27, 0.2);
        color: #991b1b;
      }
      .name {
        margin: 0;
        font-size: 1rem;
        line-height: 1.3;
        letter-spacing: -0.01em;
        color: #1e293b;
      }
      .desc {
        margin: 0;
        font-size: 0.82rem;
        color: #64748b;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .sku {
        margin: 0;
        font-size: 0.68rem;
        color: #94a3b8;
      }
      .pack-label {
        font-size: 0.72rem;
        font-weight: 700;
        color: #475569;
        margin-top: 4px;
      }
      .pack-select {
        font: inherit;
        font-size: 0.86rem;
        padding: 9px 10px;
        border-radius: 12px;
        border: 1px solid var(--glass-border-strong);
        /* Stronger fill than other glass controls: the open option list is
           rendered by the OS and must stay fully legible. */
        background: var(--glass-bg-strong);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
        width: 100%;
        transition:
          border-color 0.18s ease,
          box-shadow 0.18s ease;
      }
      .pack-select:focus {
        border-color: rgba(21, 128, 61, 0.5);
        box-shadow: var(--focus-ring);
        outline: none;
      }
      .price-row {
        display: flex;
        align-items: baseline;
        gap: 8px;
        flex-wrap: wrap;
        margin-top: auto;
        padding-top: 6px;
      }
      .price {
        font-size: 1.15rem;
        font-weight: 800;
        color: #14532d;
      }
      .mrp {
        font-size: 0.82rem;
        color: #94a3b8;
        text-decoration: line-through;
      }
      .save {
        font-size: 0.78rem;
        font-weight: 700;
        color: #dc2626;
      }
      .add-btn,
      .sub-btn {
        margin-top: 8px;
        border: 0;
        border-radius: 14px;
        padding: 11px 14px;
        font: inherit;
        font-weight: 800;
        font-size: 0.9rem;
        cursor: pointer;
        width: 100%;
        transition:
          transform 0.18s var(--ease-apple),
          background-color 0.18s ease,
          color 0.18s ease,
          box-shadow 0.18s ease,
          filter 0.18s ease;
      }
      .add-btn:active,
      .sub-btn:active {
        transform: scale(0.98);
      }
      .add-btn {
        /* Translucent fill only (no own backdrop blur): the card already
           blurs the page behind it, and a blur per card in a 25-item grid
           is the biggest scroll-jank risk. Hover fills solid green. */
        background: var(--glass-bg-soft);
        color: #15803d;
        border: 1.5px solid #15803d;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
      }
      .add-btn:hover {
        background: #15803d;
        color: #fff;
        box-shadow:
          0 6px 16px rgba(21, 128, 61, 0.25),
          inset 0 1px 0 rgba(255, 255, 255, 0.25);
      }
      .sub-btn {
        background: linear-gradient(135deg, rgba(124, 58, 237, 0.94), rgba(37, 99, 235, 0.94));
        color: #fff;
        box-shadow:
          0 6px 18px rgba(99, 60, 200, 0.22),
          inset 0 1px 0 rgba(255, 255, 255, 0.35);
      }
      .sub-btn:hover {
        filter: brightness(1.06);
      }
      .stepper {
        margin-top: 8px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: #15803d;
        color: #fff;
        border-radius: 14px;
        padding: 6px;
        font-weight: 800;
        font-size: 0.9rem;
        box-shadow:
          0 6px 16px rgba(21, 128, 61, 0.25),
          inset 0 1px 0 rgba(255, 255, 255, 0.25);
      }
      .stepper button {
        border: 0;
        background: rgba(255, 255, 255, 0.92);
        color: #15803d;
        width: 34px;
        height: 34px;
        border-radius: 10px;
        font-size: 1.1rem;
        font-weight: 800;
        cursor: pointer;
        transition: transform 0.15s var(--ease-apple);
      }
      .stepper button:active {
        transform: scale(0.92);
      }
    `,
  ],
})
export class ProductCardComponent {
  readonly cart = inject(CartStore);
  readonly product = input.required<Product>();
  readonly substitutesRequested = output<number>();

  private readonly selectedId = signal<number | null>(null);

  readonly selectedVariant = computed<ProductVariant | undefined>(() => {
    const variants = this.product().variants;
    const chosen = this.selectedId();
    return (
      variants.find((v) => v.id === chosen) ?? variants.find((v) => v.stockQuantity > 0) ?? variants[0]
    );
  });

  readonly pct = computed(() => {
    const v = this.selectedVariant();
    return v ? discountPct(v.mrpInr, v.sellingPriceInr) : 0;
  });

  readonly cartQty = computed(() => {
    const v = this.selectedVariant();
    return v ? this.cart.quantityOf(v.id) : 0;
  });

  readonly icon = computed(() => categoryIcon(this.product().categorySlug));

  readonly stockLabel = computed(() => {
    const v = this.selectedVariant();
    if (!v || v.stockQuantity === 0) return 'Out of Stock';
    if (v.stockQuantity <= 5) return `Only ${v.stockQuantity} left`;
    return 'In Stock';
  });

  readonly fmt = inr;

  onPackChange(event: Event): void {
    const value = (event.target as HTMLSelectElement | null)?.value;
    const id = value ? Number.parseInt(value, 10) : Number.NaN;
    if (Number.isFinite(id)) this.selectedId.set(id);
  }

  addToCart(product: Product, variant: ProductVariant): void {
    this.cart.addProductVariant(product, variant, 1);
  }
}
