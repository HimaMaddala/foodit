import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CartService } from '../core/cart.service';

@Component({
  selector: 'app-cart-drawer',
  template: `
    <!-- Mobile sticky bottom bar -->
    @if (cart.itemCount() > 0 && !cart.drawerOpen()) {
      <div class="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white p-3 shadow-lg sm:hidden">
        <button
          type="button"
          (click)="cart.openDrawer()"
          class="flex w-full items-center justify-between rounded-xl bg-orange-600 px-4 py-3 text-sm font-semibold text-white"
        >
          <span>{{ cart.itemCount() }} item(s)</span>
          <span>View Cart · ₹{{ cart.subtotal() }}</span>
        </button>
      </div>
    }

    <!-- Backdrop & Slide-over Drawer -->
    @if (cart.drawerOpen()) {
      <div class="fixed inset-0 z-40 flex justify-end bg-slate-900/40 backdrop-blur-xs" (click)="cart.closeDrawer()">
        <aside
          class="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
          (click)="$event.stopPropagation()"
        >
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 class="text-lg font-bold text-slate-900">Your Cart ({{ cart.itemCount() }})</h2>
            <button
              type="button"
              (click)="cart.closeDrawer()"
              class="rounded-lg p-1.5 text-sm font-medium text-slate-500 hover:bg-slate-100"
            >
              ✕
            </button>
          </div>

          @if (error()) {
            <div class="mx-5 mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {{ error() }}
            </div>
          }

          <div class="flex-1 overflow-y-auto px-5 py-4">
            @if (cart.cart().items.length === 0) {
              <div class="py-16 text-center">
                <p class="text-sm font-medium text-slate-600">Your cart is empty.</p>
                <p class="mt-1 text-xs text-slate-400">Add items from any restaurant menu.</p>
              </div>
            } @else {
              <div class="space-y-3">
                @for (item of cart.cart().items; track item.id) {
                  <div class="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                    <div class="min-w-0 flex-1">
                      <p class="truncate text-sm font-semibold text-slate-900">{{ item.name }}</p>
                      <p class="text-xs text-slate-500">₹{{ item.price }} each</p>
                    </div>
                    <div class="flex items-center gap-2">
                      <button
                        type="button"
                        (click)="decrement(item.id, item.quantity)"
                        class="h-7 w-7 rounded-lg border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-100"
                      >
                        −
                      </button>
                      <span class="w-5 text-center text-sm font-semibold">{{ item.quantity }}</span>
                      <button
                        type="button"
                        (click)="increment(item.id, item.quantity)"
                        class="h-7 w-7 rounded-lg border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-100"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        (click)="remove(item.id)"
                        class="ml-1 text-xs font-medium text-red-600 hover:text-red-700"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                }
              </div>
            }
          </div>

          @if (cart.cart().items.length > 0) {
            <div class="border-t border-slate-200 bg-slate-50 px-5 py-4">
              <div class="flex items-center justify-between text-base font-bold text-slate-900">
                <span>Subtotal</span>
                <span>₹{{ cart.subtotal() }}</span>
              </div>
              <button
                type="button"
                (click)="goToCheckout()"
                class="mt-4 w-full rounded-xl bg-orange-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-orange-700"
              >
                Proceed to Checkout
              </button>
            </div>
          }
        </aside>
      </div>
    }
  `
})
export class CartDrawerComponent {
  protected readonly cart = inject(CartService);
  private readonly router = inject(Router);

  protected readonly error = signal<string | null>(null);

  increment(id: string, currentQty: number): void {
    this.error.set(null);
    this.cart.updateQuantity(id, currentQty + 1).subscribe({
      error: (err) => this.error.set(err?.error?.error ?? 'Could not update quantity')
    });
  }

  decrement(id: string, currentQty: number): void {
    this.error.set(null);
    if (currentQty <= 1) {
      this.remove(id);
      return;
    }
    this.cart.updateQuantity(id, currentQty - 1).subscribe({
      error: (err) => this.error.set(err?.error?.error ?? 'Could not update quantity')
    });
  }

  remove(id: string): void {
    this.error.set(null);
    this.cart.removeItem(id).subscribe({
      error: (err) => this.error.set(err?.error?.error ?? 'Could not remove item')
    });
  }

  goToCheckout(): void {
    this.cart.closeDrawer();
    this.router.navigate(['/checkout']);
  }
}
