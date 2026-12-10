import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../core/api.config';
import {
  CouponValidateResponse,
  CreateOrderRequest,
  Order,
  Product,
  RecipeToCartResult,
  SubstitutesResult,
} from '../models/catalog.model';

export interface ProductFilters {
  category?: string;
  search?: string;
  organicOnly?: boolean;
  inStockOnly?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  getProducts(filters: ProductFilters = {}): Observable<Product[]> {
    let params = new HttpParams();
    if (filters.category) params = params.set('category', filters.category);
    if (filters.search) params = params.set('search', filters.search);
    if (filters.organicOnly) params = params.set('organicOnly', 'true');
    if (filters.inStockOnly) params = params.set('inStockOnly', 'true');
    return this.http.get<Product[]>(`${this.baseUrl}/products`, { params });
  }

  validateCoupon(code: string, subtotalInr: number): Observable<CouponValidateResponse> {
    return this.http.post<CouponValidateResponse>(`${this.baseUrl}/coupons/validate`, {
      code,
      subtotalInr,
    });
  }

  createOrder(payload: CreateOrderRequest): Observable<Order> {
    return this.http.post<Order>(`${this.baseUrl}/orders`, payload);
  }

  getOrder(orderNumber: string): Observable<Order> {
    return this.http.get<Order>(`${this.baseUrl}/orders/${encodeURIComponent(orderNumber)}`);
  }

  recipeToCart(recipe: string, servings?: number): Observable<RecipeToCartResult> {
    return this.http.post<RecipeToCartResult>(`${this.baseUrl}/ai/recipe-to-cart`, {
      recipe,
      ...(servings !== undefined ? { servings } : {}),
    });
  }

  substitutes(variantId: number): Observable<SubstitutesResult> {
    return this.http.post<SubstitutesResult>(`${this.baseUrl}/ai/substitutes`, { variantId });
  }
}

/** Human-friendly message from any backend / network failure. */
export function apiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as { error?: unknown; message?: unknown } | null;
    if (err.status === 0) {
      return 'Cannot reach the backend API. Is the backend running (locally on :8000, or hosted and API_BASE_URL set for this build)? (see README)';
    }
    if (err.status === 409 && body?.error === 'Insufficient stock') {
      const b = err.error as { requested?: number; available?: number };
      return `Insufficient stock — requested ${b.requested ?? '?'}, only ${b.available ?? '?'} available. Please reduce quantities.`;
    }
    if (typeof body?.error === 'string') return body.error;
    if (typeof body?.message === 'string') return body.message;
    return `${fallback} (HTTP ${err.status})`;
  }
  return fallback;
}
