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
        background: #fff;
        border-bottom: 1px solid #e3e9dc;
        box-shadow: 0 2px 14px rgba(31, 68, 34, 0.07);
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
        font-size: 1.5rem;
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
        background: #f1f5ef;
        border: 1px solid #dbe5d2;
        border-radius: 999px;
        padding: 8px 14px;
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
        border-radius: 999px;
        padding: 9px 16px;
        font: inherit;
        font-weight: 700;
        font-size: 0.88rem;
        cursor: pointer;
      }
      .ai-btn {
        background: linear-gradient(135deg, #7c3aed, #2563eb);
        color: #fff;
      }
      .cart-btn {
        background: #14532d;
        color: #fff;
        position: relative;
      }
      .cart-badge {
        background: #facc15;
        color: #14532d;
        border-radius: 999px;
        padding: 1px 7px;
        font-size: 0.72rem;
        margin-left: 6px;
      }
      .nav-link {
        color: #14532d;
        font-weight: 700;
        font-size: 0.88rem;
        text-decoration: none;
        padding: 9px 10px;
        white-space: nowrap;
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
        border: 1px solid #dbe5d2;
        background: #f8faf6;
        border-radius: 999px;
        padding: 7px 14px;
        font: inherit;
        font-size: 0.84rem;
        font-weight: 600;
        color: #334155;
        cursor: pointer;
        white-space: nowrap;
      }
      .cat-chip.active {
        background: #14532d;
        border-color: #14532d;
        color: #fff;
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
