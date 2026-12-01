import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CartService } from '../core/cart.service';
import { OrderResponse, OrderService } from '../core/order.service';

@Component({
  selector: 'app-checkout',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="mx-auto max-w-2xl space-y-6">
      <a routerLink="/" class="inline-flex items-center text-sm font-medium text-slate-600 hover:text-orange-600">
        ← Back to restaurants
      </a>

      <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h1 class="text-2xl font-bold text-slate-900">Checkout</h1>

        @if (error()) {
          <div class="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {{ error() }}
          </div>
        }

        @if (createdOrder(); as order) {
          <div class="mt-6 space-y-4">
            <div class="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p class="text-sm font-semibold text-amber-900">Order created — awaiting mock payment</p>
              <p class="mt-1 text-xs text-amber-700">Order ID: {{ order.id }}</p>
              <p class="mt-1 text-xs text-amber-700">Deliver to: {{ order.deliveryAddress }}</p>
            </div>

            <div class="space-y-2 border-t border-slate-100 pt-4">
              @for (item of order.items; track item.menuItemId) {
                <div class="flex justify-between text-sm text-slate-700">
                  <span>{{ item.quantity }}× {{ item.name }}</span>
                  <span class="font-medium">₹{{ item.price * item.quantity }}</span>
                </div>
              }
              <div class="flex justify-between border-t border-slate-100 pt-3 text-base font-bold text-slate-900">
                <span>Total</span>
                <span>₹{{ order.totalAmount }}</span>
              </div>
            </div>

            <button
              type="button"
              [disabled]="submitting()"
              (click)="payNow(order.id)"
              class="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {{ submitting() ? 'Processing payment...' : 'Pay ₹' + order.totalAmount + ' (Mock Payment)' }}
            </button>
          </div>
        } @else if (cart.cart().items.length === 0) {
          <div class="py-10 text-center">
            <p class="text-sm font-medium text-slate-600">Your cart is empty.</p>
            <a routerLink="/" class="mt-3 inline-block rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white">
              Browse Restaurants
            </a>
          </div>
        } @else {
          <form class="mt-6 space-y-5" (ngSubmit)="placeOrder()">
            <div>
              <label class="block text-sm font-medium text-slate-700" for="address">Delivery Address</label>
              <textarea
                id="address"
                name="address"
                rows="3"
                required
                [(ngModel)]="deliveryAddress"
                placeholder="Flat 402, Green Valley Apartments, MG Road"
                class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:ring-2 focus:ring-orange-200 focus:outline-none"
              ></textarea>
            </div>

            <div class="space-y-2 rounded-xl bg-slate-50 p-4">
              <h2 class="text-sm font-semibold text-slate-800">Order Summary</h2>
              @for (item of cart.cart().items; track item.id) {
                <div class="flex justify-between text-sm text-slate-600">
                  <span>{{ item.quantity }}× {{ item.name }}</span>
                  <span>₹{{ item.lineTotal }}</span>
                </div>
              }
              <div class="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                <span>Total</span>
                <span>₹{{ cart.subtotal() }}</span>
              </div>
            </div>

            <button
              type="submit"
              [disabled]="submitting()"
              class="w-full rounded-xl bg-orange-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:opacity-50"
            >
              {{ submitting() ? 'Creating order...' : 'Continue to Payment' }}
            </button>
          </form>
        }
      </div>
    </div>
  `
})
export class CheckoutComponent implements OnInit {
  protected readonly cart = inject(CartService);
  private readonly orderService = inject(OrderService);
  private readonly router = inject(Router);

  deliveryAddress = '';
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly createdOrder = signal<OrderResponse | null>(null);

  ngOnInit(): void {
    this.cart.loadCart();
  }

  placeOrder(): void {
    if (!this.deliveryAddress.trim()) return;
    this.submitting.set(true);
    this.error.set(null);

    this.orderService.checkout(this.deliveryAddress).subscribe({
      next: (order) => {
        this.submitting.set(false);
        this.cart.clearLocal();
        this.createdOrder.set(order);
      },
      error: (err) => {
        this.submitting.set(false);
        this.error.set(err?.error?.error ?? 'Checkout failed. Please try again.');
      }
    });
  }

  payNow(orderId: string): void {
    this.submitting.set(true);
    this.error.set(null);

    this.orderService.pay(orderId).subscribe({
      next: (order) => {
        this.submitting.set(false);
        this.router.navigate(['/orders', order.id]);
      },
      error: (err) => {
        this.submitting.set(false);
        this.error.set(err?.error?.error ?? 'Payment failed. Please try again.');
      }
    });
  }
}
