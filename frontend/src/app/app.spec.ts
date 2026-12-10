import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { CartLine } from './models/catalog.model';
import { CartStore } from './store/cart.store';

function cartLine(overrides: Partial<CartLine> = {}): CartLine {
  return {
    variantId: 9,
    productId: 5,
    productName: 'Potato',
    brand: 'Nandini',
    packSize: '1 kg',
    sku: 'SKU-0009',
    mrpInr: 60,
    sellingPriceInr: 80,
    stockQuantity: 35,
    quantity: 2,
    ...overrides,
  };
}

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the storefront header', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-header')).toBeTruthy();
    expect(compiled.textContent).toContain('bigBasket');
  });
});

describe('CartStore (Signals)', () => {
  let store: CartStore;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(CartStore);
  });

  it('adds lines keyed by variantId and computes subtotal', () => {
    store.addLine(cartLine());
    store.addLine(cartLine({ variantId: 10, packSize: '5 kg', sku: 'SKU-0010', stockQuantity: 4, quantity: 1 }));
    expect(store.lineCount()).toBe(2);
    expect(store.itemCount()).toBe(3);
    expect(store.subtotalInr()).toBe(80 * 2 + 80);
  });

  it('caps quantity at stockQuantity', () => {
    store.addLine(cartLine({ quantity: 999 }));
    expect(store.quantityOf(9)).toBe(35);
  });

  it('delivery fee follows the backend ₹1,499 rule (₹130 below, ₹10 at/above after discount)', () => {
    store.addLine(cartLine({ sellingPriceInr: 100, quantity: 14, stockQuantity: 99 }));
    expect(store.subtotalInr()).toBe(1400);
    expect(store.deliveryFeeInr()).toBe(130);
    store.addLine(cartLine({ sellingPriceInr: 100, quantity: 1, stockQuantity: 99 }));
    expect(store.subtotalInr()).toBe(1500);
    expect(store.deliveryFeeInr()).toBe(10);
    expect(store.hasReducedDelivery()).toBe(true);
  });

  it('removing all quantity removes the line; clear() resets coupon too', () => {
    store.addLine(cartLine());
    store.setQuantity(9, 0);
    expect(store.lineCount()).toBe(0);
    store.addLine(cartLine());
    store.clear();
    expect(store.items()).toEqual([]);
    expect(store.couponApplied()).toBe(false);
  });
});
