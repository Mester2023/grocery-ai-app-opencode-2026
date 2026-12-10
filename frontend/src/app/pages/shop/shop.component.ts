import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ProductCardComponent } from '../../components/product-card/product-card.component';
import { DELIVERY_FEE_REDUCED_INR, FREE_DELIVERY_THRESHOLD_INR } from '../../core/api.config';
import { CategoryOption, Product } from '../../models/catalog.model';
import { ApiService, apiErrorMessage } from '../../services/api.service';
import { CartStore } from '../../store/cart.store';
import { FiltersStore } from '../../store/filters.store';

export const CATEGORIES: CategoryOption[] = [
  { slug: 'fruits-vegetables', name: 'Fruits & Vegetables', icon: '🥬' },
  { slug: 'dairy-bakery', name: 'Dairy & Bakery', icon: '🥛' },
  { slug: 'staples-atta-rice', name: 'Staples, Atta & Rice', icon: '🍚' },
  { slug: 'masalas-oils-dry-fruits', name: 'Masalas, Oils & Dry Fruits', icon: '🌶️' },
  { slug: 'snacks-branded-foods', name: 'Snacks & Branded Foods', icon: '🍪' },
  { slug: 'beverages', name: 'Beverages', icon: '🥤' },
];

@Component({
  selector: 'app-shop',
  imports: [ProductCardComponent],
  template: `
    <section class="hero">
      <div>
        <h1>Fresh groceries, delivered fast 🚚</h1>
        <p>
          Orders of <strong>₹{{ thresholdInr }}+</strong> (after discount) get
          <strong>₹{{ reducedFeeInr }} delivery</strong>; standard delivery fee is ₹130.
        </p>
      </div>
      <button type="button" class="hero-ai" (click)="cart.aiRecipeOpen.set(true)">✨ Cook something — AI builds your cart</button>
    </section>

    <div class="filters">
      <label><input type="checkbox" [checked]="organicOnly()" (change)="toggleOrganic($event)" /> Organic only</label>
      <label><input type="checkbox" [checked]="inStockOnly()" (change)="toggleInStock($event)" /> In stock only</label>
      @if (hasFilters()) {
        <button type="button" class="clear" (click)="clearFilters()">Clear filters</button>
      }
    </div>

    @if (loading()) {
      <p class="state">Loading products from the store…</p>
    } @else if (error()) {
      <div class="error-box">
        <p><strong>Could not load products.</strong> {{ error() }}</p>
        <button type="button" (click)="loadNow()">Retry</button>
      </div>
    } @else if (products().length === 0) {
      <div class="empty">
        <p class="empty-icon">🔍</p>
        <p>No products match your filters. Try another search or category.</p>
        <button type="button" (click)="clearFilters()">Show everything</button>
      </div>
    } @else {
      <p class="count">
        {{ products().length }} product{{ products().length === 1 ? '' : 's' }}
        @if (searchQuery()) {
          for “{{ searchQuery() }}”
        }
      </p>
      <section class="grid" aria-label="Products">
        @for (product of products(); track product.id) {
          <app-product-card [product]="product" (substitutesRequested)="cart.substitutesVariantId.set($event)" />
        }
      </section>
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .hero {
        /* Frosted banner: mint→cream→white translucent tint so the green/
           yellow orbs behind the hero blur visibly through the panel edge
           and tint, instead of the old plain white wash. */
        position: relative;
        width: calc(100% - 32px);
        max-width: 1208px;
        margin: 22px auto 0;
        padding: 26px 28px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 18px;
        flex-wrap: wrap;
        background: linear-gradient(
          120deg,
          rgba(187, 247, 208, 0.55),
          rgba(255, 255, 255, 0.5) 48%,
          rgba(254, 240, 138, 0.52)
        );
        -webkit-backdrop-filter: var(--glass-blur-strong);
        backdrop-filter: var(--glass-blur-strong);
        border: 1px solid var(--glass-border-light);
        border-radius: var(--radius-panel);
        box-shadow: var(--glass-shadow-lg);
      }
      .hero h1 {
        margin: 0;
        font-size: clamp(1.4rem, 3vw, 2rem);
        line-height: 1.15;
        color: #14532d;
        letter-spacing: -0.03em;
      }
      .hero p {
        margin: 8px 0 0;
        color: #475569;
        line-height: 1.5;
        max-width: 560px;
      }
      .hero-ai {
        border: 0;
        border-radius: var(--radius-pill);
        padding: 13px 20px;
        font: inherit;
        font-weight: 800;
        color: #fff;
        cursor: pointer;
        background: linear-gradient(135deg, rgba(124, 58, 237, 0.94), rgba(37, 99, 235, 0.94));
        box-shadow:
          0 8px 24px rgba(99, 60, 200, 0.22),
          inset 0 1px 0 rgba(255, 255, 255, 0.35);
        transition:
          transform 0.18s var(--ease-apple),
          filter 0.18s ease;
      }
      .hero-ai:hover {
        filter: brightness(1.06);
        transform: translateY(-1px);
      }
      .hero-ai:active {
        transform: scale(0.97);
      }
      .filters {
        width: calc(100% - 32px);
        max-width: 1208px;
        margin: 16px auto 0;
        padding: 11px 18px;
        display: flex;
        gap: 18px;
        align-items: center;
        flex-wrap: wrap;
        font-size: 0.9rem;
        color: #334155;
        background: var(--glass-bg-soft);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        border: 1px solid var(--glass-border-light);
        border-radius: var(--radius-pill);
        box-shadow: var(--glass-shadow-sm);
      }
      .filters input {
        accent-color: #15803d;
        width: 16px;
        height: 16px;
        vertical-align: -2px;
      }
      .clear {
        border: 1px solid var(--glass-border-strong);
        background: var(--glass-bg-strong);
        border-radius: var(--radius-pill);
        padding: 6px 14px;
        font: inherit;
        font-weight: 700;
        cursor: pointer;
        color: #14532d;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
        transition: transform 0.15s var(--ease-apple);
      }
      .clear:active {
        transform: scale(0.96);
      }
      .state {
        max-width: 720px;
        margin: 36px auto;
        text-align: center;
        color: #64748b;
        padding: 36px 22px;
        background: var(--glass-bg-soft);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        border: 1px solid var(--glass-border);
        border-radius: var(--radius-card);
        box-shadow: var(--glass-shadow-sm);
      }
      .error-box {
        max-width: 720px;
        margin: 36px auto;
        background: rgba(254, 242, 242, 0.82);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        border: 1px solid rgba(220, 38, 38, 0.22);
        color: #7f1d1d;
        border-radius: var(--radius-card);
        box-shadow: var(--glass-shadow-sm);
        padding: 22px;
        text-align: center;
      }
      .error-box button,
      .empty button {
        border: 0;
        background: #14532d;
        color: #fff;
        border-radius: 999px;
        padding: 10px 18px;
        font: inherit;
        font-weight: 700;
        cursor: pointer;
      }
      .empty {
        max-width: 720px;
        margin: 36px auto;
        text-align: center;
        color: #475569;
        padding: 40px 22px;
        background: var(--glass-bg);
        -webkit-backdrop-filter: var(--glass-blur);
        backdrop-filter: var(--glass-blur);
        border: 1px solid var(--glass-border);
        border-radius: var(--radius-panel);
        box-shadow: var(--glass-shadow);
      }
      .empty p {
        margin: 8px 0 16px;
      }
      .empty-icon {
        font-size: 2.6rem;
        margin: 0;
      }
      .count {
        max-width: 1240px;
        margin: 16px auto 0;
        padding: 0 16px;
        color: #64748b;
        font-size: 0.88rem;
      }
      .grid {
        max-width: 1240px;
        margin: 14px auto 44px;
        padding: 0 16px;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
        gap: 20px;
      }
    `,
  ],
})
export class ShopComponent {
  private readonly api = inject(ApiService);
  private readonly destroyRef = inject(DestroyRef);
  readonly cart = inject(CartStore);
  private readonly filters = inject(FiltersStore);

  /** Category slug + search text live in the shared FiltersStore (header writes, shop reads). */
  readonly activeCategory = this.filters.activeCategory;
  readonly searchQuery = this.filters.searchQuery;

  readonly products = signal<Product[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly organicOnly = signal(false);
  readonly inStockOnly = signal(false);

  readonly thresholdInr = FREE_DELIVERY_THRESHOLD_INR;
  readonly reducedFeeInr = DELIVERY_FEE_REDUCED_INR;

  readonly hasFilters = computed(
    () =>
      this.activeCategory() !== '' ||
      this.searchQuery().trim() !== '' ||
      this.organicOnly() ||
      this.inStockOnly(),
  );

  constructor() {
    // Reload (debounced, so search typing doesn't spam the API) whenever any
    // filter signal changes — including the initial run.
    effect((onCleanup) => {
      const filters = {
        category: this.activeCategory(),
        search: this.searchQuery(),
        organicOnly: this.organicOnly(),
        inStockOnly: this.inStockOnly(),
      };
      const timer = setTimeout(() => {
        untracked(() =>
          this.load({
            category: filters.category || undefined,
            search: filters.search.trim() || undefined,
            organicOnly: filters.organicOnly,
            inStockOnly: filters.inStockOnly,
          }),
        );
      }, 250);
      onCleanup(() => clearTimeout(timer));
    });
  }

  toggleOrganic(event: Event): void {
    this.organicOnly.set((event.target as HTMLInputElement | null)?.checked ?? false);
  }

  toggleInStock(event: Event): void {
    this.inStockOnly.set((event.target as HTMLInputElement | null)?.checked ?? false);
  }

  clearFilters(): void {
    this.organicOnly.set(false);
    this.inStockOnly.set(false);
    this.filters.clear();
  }

  loadNow(): void {
    this.load({
      category: this.activeCategory() || undefined,
      search: this.searchQuery().trim() || undefined,
      organicOnly: this.organicOnly(),
      inStockOnly: this.inStockOnly(),
    });
  }

  private load(filters: {
    category?: string;
    search?: string;
    organicOnly: boolean;
    inStockOnly: boolean;
  }): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .getProducts(filters)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (products) => {
          this.products.set(products);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.products.set([]);
          this.error.set(apiErrorMessage(err, 'Failed to load products.'));
          this.loading.set(false);
        },
      });
  }
}
