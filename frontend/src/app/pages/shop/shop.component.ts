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
        max-width: 1240px;
        margin: 18px auto 0;
        padding: 0 16px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 16px;
        flex-wrap: wrap;
      }
      .hero h1 {
        margin: 0;
        font-size: clamp(1.4rem, 3vw, 2rem);
        color: #14532d;
        letter-spacing: -0.02em;
      }
      .hero p {
        margin: 6px 0 0;
        color: #475569;
        max-width: 560px;
      }
      .hero-ai {
        border: 0;
        border-radius: 999px;
        padding: 13px 20px;
        font: inherit;
        font-weight: 800;
        color: #fff;
        cursor: pointer;
        background: linear-gradient(135deg, #7c3aed, #2563eb);
        box-shadow: 0 8px 20px rgba(124, 58, 237, 0.28);
      }
      .filters {
        max-width: 1240px;
        margin: 14px auto 0;
        padding: 0 16px;
        display: flex;
        gap: 18px;
        align-items: center;
        flex-wrap: wrap;
        font-size: 0.9rem;
        color: #334155;
      }
      .filters input {
        accent-color: #15803d;
        width: 16px;
        height: 16px;
        vertical-align: -2px;
      }
      .clear {
        border: 1px solid #cbd5c0;
        background: #fff;
        border-radius: 999px;
        padding: 6px 14px;
        font: inherit;
        font-weight: 700;
        cursor: pointer;
        color: #14532d;
      }
      .state {
        text-align: center;
        color: #64748b;
        padding: 56px 16px;
      }
      .error-box {
        max-width: 720px;
        margin: 36px auto;
        background: #fef2f2;
        border: 1px solid #fecaca;
        color: #7f1d1d;
        border-radius: 16px;
        padding: 20px;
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
        text-align: center;
        color: #475569;
        padding: 48px 16px;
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
        margin: 12px auto 40px;
        padding: 0 16px;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
        gap: 16px;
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
