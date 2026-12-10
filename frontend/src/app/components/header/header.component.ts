import { Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CategoryOption } from '../../models/catalog.model';
import { CartStore } from '../../store/cart.store';

@Component({
  selector: 'app-header',
  imports: [RouterLink],
  template: `
    <header class="header">
      <div class="topbar">
        <a class="brand" routerLink="/" aria-label="BigBasket AI home">
          <span class="brand-mark">🛒</span>
          <span class="brand-name">bigBasket<em> ai</em></span>
        </a>
        <div class="location" title="Delivery location">
          <span>📍 Deliver to</span>
          <strong>Bengaluru 560001</strong>
        </div>
        <label class="search">
          <span class="search-icon" aria-hidden="true">🔍</span>
          <input
            type="search"
            [value]="searchQuery()"
            placeholder='Search "atta", "milk", "mangoes"…'
            aria-label="Search products"
            (input)="onSearch($event)"
          />
        </label>
        <nav class="actions">
          <button type="button" class="ai-btn" (click)="cart.aiRecipeOpen.set(true)">✨ AI Recipe</button>
          <a class="nav-link" routerLink="/track">Track Order</a>
          <button type="button" class="cart-btn" (click)="cart.openDrawer()" aria-label="Open cart">
            🧺 Cart
            @if (cart.itemCount() > 0) {
              <span class="cart-badge">{{ cart.itemCount() }}</span>
            }
          </button>
        </nav>
      </div>
      <nav class="categories" aria-label="Categories">
        <button
          type="button"
          class="cat-chip"
          [class.active]="activeCategory() === ''"
          (click)="categorySelected.emit('')"
        >
          🧰 All
        </button>
        @for (cat of categories(); track cat.slug) {
          <button
            type="button"
            class="cat-chip"
            [class.active]="activeCategory() === cat.slug"
            (click)="categorySelected.emit(cat.slug)"
          >
            {{ cat.icon }} {{ cat.name }}
          </button>
        }
      </nav>
    </header>
  `,
  styles: [
    `
      :host {
        display: block;
        position: sticky;
        top: 0;
        z-index: 40;
      }
      .header {
        /* Unmistakable frosted bar: green→white→yellow translucent tint over
           the saturated fixed orbs, so scrolling content visibly blurs and
           saturates underneath the sticky header. */
        background: linear-gradient(
          90deg,
          rgba(187, 247, 208, 0.62),
          rgba(255, 255, 255, 0.55) 45%,
          rgba(254, 249, 195, 0.6)
        );
        -webkit-backdrop-filter: var(--glass-blur-strong);
        backdrop-filter: var(--glass-blur-strong);
        border-bottom: 1px solid var(--glass-border-light);
        box-shadow:
          0 10px 32px rgba(20, 83, 45, 0.18),
          0 2px 8px rgba(20, 83, 45, 0.1),
          inset 0 1px 0 rgba(255, 255, 255, 0.9),
          inset 0 -1px 0 rgba(255, 255, 255, 0.55);
      }
      .topbar {
        max-width: 1240px;
        margin: 0 auto;
        padding: 12px 16px;
        display: flex;
        align-items: center;
        gap: 16px;
        flex-wrap: wrap;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 8px;
        text-decoration: none;
        color: #14532d;
        font-size: 1.35rem;
        font-weight: 800;
        letter-spacing: -0.02em;
        white-space: nowrap;
      }
      .brand em {
        font-style: normal;
        color: #65a30d;
      }
      .brand-mark {
        font-size: 1.35rem;
        line-height: 1;
        padding: 7px 9px;
        border-radius: 14px;
        background: var(--glass-bg-soft);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        border: 1px solid var(--glass-border);
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.8),
          0 4px 12px rgba(20, 83, 45, 0.1);
      }
      .location {
        display: flex;
        flex-direction: column;
        font-size: 0.72rem;
        color: #64748b;
        line-height: 1.25;
        white-space: nowrap;
      }
      .location strong {
        color: #1e293b;
        font-size: 0.8rem;
      }
      .search {
        flex: 1 1 260px;
        display: flex;
        align-items: center;
        gap: 8px;
        background: var(--glass-bg-soft);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        border: 1px solid var(--glass-border-light);
        border-radius: var(--radius-pill);
        padding: 9px 15px;
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.9),
          0 4px 14px rgba(20, 83, 45, 0.12);
        transition:
          box-shadow 0.2s var(--ease-apple),
          border-color 0.2s ease;
      }
      .search:focus-within {
        border-color: rgba(21, 128, 61, 0.45);
        box-shadow: var(--focus-ring);
      }
      .search input {
        border: 0;
        outline: 0;
        background: transparent;
        width: 100%;
        font: inherit;
        font-size: 0.92rem;
      }
      .actions {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-left: auto;
      }
      .ai-btn,
      .cart-btn {
        border: 0;
        border-radius: var(--radius-pill);
        padding: 9px 16px;
        font: inherit;
        font-weight: 700;
        font-size: 0.88rem;
        cursor: pointer;
        transition:
          transform 0.18s var(--ease-apple),
          box-shadow 0.18s ease,
          filter 0.18s ease;
      }
      .ai-btn:active,
      .cart-btn:active {
        transform: scale(0.97);
      }
      .ai-btn {
        /* Matte violet-blue: same AI identity, calmer than a neon gradient. */
        background: linear-gradient(135deg, rgba(124, 58, 237, 0.94), rgba(37, 99, 235, 0.94));
        color: #fff;
        box-shadow:
          0 6px 18px rgba(99, 60, 200, 0.22),
          inset 0 1px 0 rgba(255, 255, 255, 0.35);
      }
      .ai-btn:hover {
        filter: brightness(1.06);
      }
      .cart-btn {
        background: var(--bb-green-900);
        color: #fff;
        position: relative;
        box-shadow:
          0 6px 18px rgba(20, 83, 45, 0.22),
          inset 0 1px 0 rgba(255, 255, 255, 0.22);
      }
      .cart-btn:hover {
        filter: brightness(1.08);
      }
      .cart-badge {
        /* BigBasket yellow accent — kept solid for legibility on the green pill. */
        background: #facc15;
        color: #14532d;
        border-radius: 999px;
        padding: 1px 7px;
        font-size: 0.72rem;
        font-weight: 800;
        margin-left: 6px;
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.55),
          0 2px 6px rgba(20, 83, 45, 0.35);
      }
      .nav-link {
        color: #14532d;
        font-weight: 700;
        font-size: 0.88rem;
        text-decoration: none;
        padding: 9px 14px;
        white-space: nowrap;
        border-radius: var(--radius-pill);
        border: 1px solid transparent;
        transition:
          background-color 0.18s ease,
          border-color 0.18s ease,
          transform 0.18s var(--ease-apple);
      }
      .nav-link:hover {
        background: var(--glass-bg-soft);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        border-color: var(--glass-border);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7);
      }
      .nav-link:active {
        transform: scale(0.97);
      }
      .categories {
        max-width: 1240px;
        margin: 0 auto;
        padding: 0 16px 12px;
        display: flex;
        gap: 8px;
        overflow-x: auto;
      }
      .cat-chip {
        border: 1px solid var(--glass-border);
        background: var(--glass-bg-soft);
        -webkit-backdrop-filter: var(--glass-blur-soft);
        backdrop-filter: var(--glass-blur-soft);
        border-radius: var(--radius-pill);
        padding: 7px 14px;
        font: inherit;
        font-size: 0.84rem;
        font-weight: 600;
        color: #334155;
        cursor: pointer;
        white-space: nowrap;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7);
        transition:
          transform 0.18s var(--ease-apple),
          background-color 0.18s ease,
          color 0.18s ease,
          box-shadow 0.18s ease;
      }
      .cat-chip:hover {
        transform: translateY(-1px);
        background: var(--glass-bg-strong);
      }
      .cat-chip:active {
        transform: scale(0.97);
      }
      .cat-chip.active {
        background: var(--bb-green-900);
        border-color: var(--bb-green-900);
        color: #fff;
        box-shadow:
          0 4px 14px rgba(20, 83, 45, 0.25),
          inset 0 1px 0 rgba(255, 255, 255, 0.22);
      }
      @media (max-width: 640px) {
        .location {
          display: none;
        }
      }
    `,
  ],
})
export class HeaderComponent {
  readonly cart = inject(CartStore);
  readonly categories = input<CategoryOption[]>([]);
  readonly activeCategory = input('');
  readonly searchQuery = input('');
  readonly categorySelected = output<string>();
  readonly searchChanged = output<string>();

  onSearch(event: Event): void {
    const value = (event.target as HTMLInputElement | null)?.value ?? '';
    this.searchChanged.emit(value);
  }
}
