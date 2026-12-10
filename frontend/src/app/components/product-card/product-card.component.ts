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
        background: #fff;
        border: 1px solid #e5eadf;
        border-radius: 16px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        transition:
          transform 0.15s ease,
          box-shadow 0.15s ease;
      }
      .card:hover {
        transform: translateY(-2px);
        box-shadow: 0 10px 28px rgba(31, 68, 34, 0.12);
      }
      .card.oos {
        opacity: 0.82;
      }
      .visual {
        position: relative;
        height: 120px;
        display: grid;
        place-items: center;
        background: linear-gradient(150deg, #eef6e6, #f8faf3);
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
        background: #dc2626;
        color: #fff;
        font-size: 0.72rem;
        font-weight: 800;
        border-radius: 999px;
        padding: 4px 9px;
      }
      .diet-dot {
        position: absolute;
        top: 10px;
        right: 10px;
        font-size: 0.62rem;
        font-weight: 800;
        color: #15803d;
        border: 1.5px solid #15803d;
        border-radius: 4px;
        padding: 2px 5px;
        background: #fff;
      }
      .diet-dot.nonveg {
        color: #b91c1c;
        border-color: #b91c1c;
      }
      .body {
        padding: 14px;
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
        background: #eef6e6;
        color: #3f6212;
        border-radius: 999px;
        padding: 2px 8px;
        font-weight: 700;
      }
      .tag.organic {
        background: #fef9c3;
        color: #854d0e;
      }
      .tag.low {
        background: #ffedd5;
        color: #9a3412;
      }
      .tag.out {
        background: #fee2e2;
        color: #991b1b;
      }
      .name {
        margin: 0;
        font-size: 1rem;
        line-height: 1.25;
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
        padding: 8px 10px;
        border-radius: 10px;
        border: 1px solid #cbd5c0;
        background: #fbfdf9;
        width: 100%;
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
        border-radius: 12px;
        padding: 11px 14px;
        font: inherit;
        font-weight: 800;
        font-size: 0.9rem;
        cursor: pointer;
        width: 100%;
      }
      .add-btn {
        background: #fff;
        color: #15803d;
        border: 1.5px solid #15803d;
      }
      .add-btn:hover {
        background: #15803d;
        color: #fff;
      }
      .sub-btn {
        background: linear-gradient(135deg, #7c3aed, #2563eb);
        color: #fff;
      }
      .stepper {
        margin-top: 8px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: #15803d;
        color: #fff;
        border-radius: 12px;
        padding: 6px;
        font-weight: 800;
        font-size: 0.9rem;
      }
      .stepper button {
        border: 0;
        background: #fff;
        color: #15803d;
        width: 34px;
        height: 34px;
        border-radius: 9px;
        font-size: 1.1rem;
        font-weight: 800;
        cursor: pointer;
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
