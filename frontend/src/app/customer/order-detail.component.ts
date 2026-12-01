import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { OrderResponse, OrderService } from '../core/order.service';

@Component({
  selector: 'app-order-detail',
  imports: [RouterLink, DatePipe],
  template: `
    <div class="mx-auto max-w-2xl space-y-6">
      <a routerLink="/orders" class="inline-flex items-center text-sm font-medium text-slate-600 hover:text-orange-600">
        ← Back to My Orders
      </a>

      @if (loading()) {
        <div class="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white"></div>
      } @else if (error()) {
        <div class="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {{ error() }}
        </div>
      } @else if (order(); as o) {
        <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 class="text-xl font-bold text-slate-900">Order #{{ o.id.slice(0, 8) }}</h1>
              <p class="mt-0.5 text-xs text-slate-500">Placed {{ o.createdAt | date:'medium' }}</p>
            </div>
            <div class="flex items-center gap-2">
              <span class="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-800">
                {{ o.status }}
              </span>
              <span class="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                {{ o.paymentStatus }}
              </span>
            </div>
          </div>

          @if (o.status === 'PENDING_PAYMENT') {
            <div class="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-center justify-between gap-4">
              <p class="text-sm text-amber-800">Payment is still pending for this order.</p>
              <button
                type="button"
                (click)="payNow(o.id)"
                class="shrink-0 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Pay ₹{{ o.totalAmount }}
              </button>
            </div>
          }

          <div class="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
            <span class="font-semibold text-slate-900">Delivery Address:</span> {{ o.deliveryAddress }}
          </div>

          <div class="space-y-2 border-t border-slate-100 pt-4">
            <h2 class="text-sm font-semibold text-slate-800">Items</h2>
            @for (item of o.items; track item.menuItemId) {
              <div class="flex justify-between text-sm text-slate-700">
                <span>{{ item.quantity }}× {{ item.name }}</span>
                <span class="font-medium">₹{{ item.price * item.quantity }}</span>
              </div>
            }
            <div class="flex justify-between border-t border-slate-100 pt-3 text-base font-bold text-slate-900">
              <span>Total</span>
              <span>₹{{ o.totalAmount }}</span>
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class OrderDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly orderService = inject(OrderService);

  protected readonly order = signal<OrderResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.error.set('Missing order ID');
      this.loading.set(false);
      return;
    }

    this.orderService.getOrder(id).subscribe({
      next: (res) => {
        this.order.set(res);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Could not load order details.');
        this.loading.set(false);
      }
    });
  }

  payNow(orderId: string): void {
    this.orderService.pay(orderId).subscribe({
      next: (updated) => this.order.set(updated),
      error: (err) => this.error.set(err?.error?.error ?? 'Payment failed')
    });
  }
}
