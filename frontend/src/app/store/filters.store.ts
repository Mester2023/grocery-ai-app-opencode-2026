import { Injectable, signal } from '@angular/core';

/**
 * Shared shop-filter signals. The header (App shell) writes them and the
 * routed Shop page reads them — a plain providedIn-root store avoids having
 * to pass inputs through <router-outlet>.
 */
@Injectable({ providedIn: 'root' })
export class FiltersStore {
  readonly activeCategory = signal('');
  readonly searchQuery = signal('');

  setCategory(slug: string): void {
    this.activeCategory.set(slug);
  }

  setSearch(query: string): void {
    this.searchQuery.set(query);
  }

  clear(): void {
    this.activeCategory.set('');
    this.searchQuery.set('');
  }
}
