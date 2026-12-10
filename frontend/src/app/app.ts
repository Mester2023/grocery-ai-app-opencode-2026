import { Component, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { AiRecipeModalComponent } from './components/ai-recipe-modal/ai-recipe-modal.component';
import { CartDrawerComponent } from './components/cart-drawer/cart-drawer.component';
import { HeaderComponent } from './components/header/header.component';
import { SubstitutesModalComponent } from './components/substitutes-modal/substitutes-modal.component';
import { API_BASE_URL } from './core/api.config';
import { CATEGORIES } from './pages/shop/shop.component';
import { CartStore } from './store/cart.store';
import { FiltersStore } from './store/filters.store';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    HeaderComponent,
    CartDrawerComponent,
    AiRecipeModalComponent,
    SubstitutesModalComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly categories = CATEGORIES;
  readonly apiBaseUrl = inject(API_BASE_URL);
  readonly cart = inject(CartStore);
  readonly filters = inject(FiltersStore);
  private readonly router = inject(Router);

  onCategorySelected(slug: string): void {
    this.filters.setCategory(slug);
    // Category chips live in the persistent header — always land on the shop,
    // even when clicked from Checkout / Tracker.
    void this.router.navigate(['/']);
  }
}
