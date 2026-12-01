import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { OrderResponse, OrderService, OrderStatus } from '../core/order.service';

@Component({
  selector: 'app-order-history',
  imports: [RouterLink, DatePipe],
  template: `
    <div class="space-y-6">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Your Orders</h1>
          <p class="text-sm text-slate-500">Track active orders or review past deliveries.</p>
        </div>
        <a routerLink="/" class="text-sm font-medium text-orange-600 hover:text-orange-700">
          Browse Restaurants
        </a>
      </div>

      @if (loading()) {
        <div class="space-y-3">
          @for (i of [1, 2, 3]; track i) {
            <div class="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"></div>
          }
        </div>
      } @else if (error()) {
        <div class="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {{ error() }}
        </div>
      } @else if (orders().length === 0) {
        <div class="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p class="text-base font-medium text-slate-700">No orders yet.</p>
          <p class="mt-1 text-sm text-slate-500">Place your first order from any restaurant.</p>
          <a routerLink="/" class="mt-4 inline-block rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white">
            Explore Restaurants
          </a>
        </div>
      } @else {
        <div class="space-y-4">
          @for (order of orders(); track order.id) {
            <a
              [routerLink]="['/orders', order.id]"
              class="block rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-orange-200 hover:shadow-md"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span class="font-mono text-xs text-slate-400">#{{ order.id.slice(0, 8) }}</span>
                  <span class="mx-2 text-slate-300">·</span>
                  <span class="text-xs text-slate-500">{{ order.createdAt | date:'medium' }}</span>
                </div>
                <div class="flex items-center gap-2">
                  <span class="rounded-full px-2.5 py-0.5 text-xs font-semibold" [class]="statusClass(order.status)">
                    {{ order.status }}
                  </span>
                  <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    {{ order.paymentStatus }}
                  </span>
                </div>
              </div>

              <div class="mt-3 flex items-center justify-between">
                <p class="text-sm text-slate-600">
                  {{ order.items.length }} item(s) · {{ order.deliveryAddress }}
                </p>
                <p class="text-base font-bold text-slate-900">₹{{ order.totalAmount }}</p>
              </div>
            </a>
          }
        </div>
      }
    </div>
  `
})
export class OrderHistoryComponent implements OnInit {
  private readonly orderService = inject(OrderService);

  protected readonly orders = signal<OrderResponse[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.orderService.listOrders().subscribe({
      next: (list) => {
        this.orders.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Could not load your orders.');
        this.loading.set(false);
      }
    });
  }

  statusClass(status: OrderStatus): string {
    switch (status) {
      case 'DELIVERED':
        return 'bg-emerald-100 text-emerald-800';
      case 'REJECTED':
        return 'bg-red-100 text-red-800';
      case 'PENDING_PAYMENT':
        return 'bg-amber-100 text-amber-800';
      default:
        return 'bg-orange-100 text-orange-800';
    }
  }
}
