import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

export interface CartItemDto {
  id: string;
  restaurantId: string;
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  lineTotal: number;
}

export interface CartResponse {
  restaurantId: string | null;
  items: CartItemDto[];
  subtotal: number;
  itemCount: number;
}

const EMPTY_CART: CartResponse = {
  restaurantId: null,
  items: [],
  subtotal: 0,
  itemCount: 0
};

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly http = inject(HttpClient);

  private readonly cartSignal = signal<CartResponse>(EMPTY_CART);
  private readonly drawerOpenSignal = signal(false);

  readonly cart = this.cartSignal.asReadonly();
  readonly drawerOpen = this.drawerOpenSignal.asReadonly();
  readonly itemCount = computed(() => this.cartSignal().itemCount);
  readonly subtotal = computed(() => this.cartSignal().subtotal);

  loadCart(): void {
    this.http.get<CartResponse>('/api/cart').subscribe({
      next: (res) => this.cartSignal.set(res),
      error: () => {}
    });
  }

  addItem(menuItemId: string, quantity = 1): Observable<CartResponse> {
    return this.http.post<CartResponse>('/api/cart/items', { menuItemId, quantity }).pipe(
      tap((res) => this.cartSignal.set(res))
    );
  }

  updateQuantity(cartItemId: string, quantity: number): Observable<CartResponse> {
    return this.http.patch<CartResponse>(`/api/cart/items/${cartItemId}`, { quantity }).pipe(
      tap((res) => this.cartSignal.set(res))
    );
  }

  removeItem(cartItemId: string): Observable<CartResponse> {
    return this.http.delete<CartResponse>(`/api/cart/items/${cartItemId}`).pipe(
      tap((res) => this.cartSignal.set(res))
    );
  }

  clearLocal(): void {
    this.cartSignal.set(EMPTY_CART);
    this.drawerOpenSignal.set(false);
  }

  openDrawer(): void {
    this.drawerOpenSignal.set(true);
  }

  closeDrawer(): void {
    this.drawerOpenSignal.set(false);
  }
}
