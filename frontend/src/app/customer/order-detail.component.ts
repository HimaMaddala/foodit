import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { OrderResponse, OrderService, OrderStatus, PaymentStatus } from '../core/order.service';
import { SseService } from '../core/sse.service';

interface OrderSseEvent {
  orderId: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  version: number;
}

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'PLACED', label: 'Placed' },
  { key: 'ACCEPTED', label: 'Accepted' },
  { key: 'PREPARING', label: 'Preparing' },
  { key: 'READY', label: 'Ready' },
  { key: 'DELIVERED', label: 'Delivered' }
];

@Component({
  selector: 'app-order-detail',
  imports: [RouterLink, DatePipe],
  template: `
    <div class="mx-auto max-w-3xl space-y-6">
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
        <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-6">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 class="text-xl font-bold text-slate-900">Order #{{ o.id.slice(0, 8) }}</h1>
              <p class="mt-0.5 text-xs text-slate-500">Placed {{ o.createdAt | date:'medium' }}</p>
            </div>
            <div class="flex items-center gap-2">
              <span class="rounded-full px-3 py-1 text-xs font-semibold" [class]="o.status === 'REJECTED' ? 'bg-red-100 text-red-800' : 'bg-orange-100 text-orange-800'">
                {{ o.status }}
              </span>
              <span class="rounded-full px-3 py-1 text-xs font-medium" [class]="o.paymentStatus === 'REFUNDED' ? 'bg-purple-100 text-purple-800' : 'bg-slate-100 text-slate-700'">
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
          } @else if (o.status === 'REJECTED') {
            <div class="rounded-xl border border-red-200 bg-red-50 p-4 space-y-1">
              <p class="text-sm font-semibold text-red-800">Order Rejected by Restaurant</p>
              <p class="text-xs text-red-700">
                @if (o.paymentStatus === 'REFUNDED') {
                  Your payment of ₹{{ o.totalAmount }} has been refunded.
                } @else {
                  A refund for ₹{{ o.totalAmount }} is being processed...
                }
              </p>
            </div>
          } @else {
            <!-- Horizontal Live Stepper -->
            <div class="pt-2">
              <div class="flex items-center justify-between">
                @for (step of steps; track step.key; let idx = $index) {
                  <div class="flex flex-1 items-center">
                    <div class="flex flex-col items-center">
                      <div
                        class="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition"
                        [class]="idx <= currentStepIndex()
                          ? 'bg-orange-600 text-white'
                          : 'border border-slate-300 bg-white text-slate-400'"
                      >
                        {{ idx < currentStepIndex() ? '✓' : idx + 1 }}
                      </div>
                      <span
                        class="mt-1.5 text-[11px] font-medium"
                        [class]="idx <= currentStepIndex() ? 'text-slate-900' : 'text-slate-400'"
                      >
                        {{ step.label }}
                      </span>
                    </div>
                    @if (idx < steps.length - 1) {
                      <div
                        class="mx-2 mb-5 h-0.5 flex-1 transition"
                        [class]="idx < currentStepIndex() ? 'bg-orange-600' : 'bg-slate-200'"
                      ></div>
                    }
                  </div>
                }
              </div>
              <p class="mt-3 text-center text-xs text-slate-400">
                Live updates connected · v{{ o.version }}
              </p>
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
export class OrderDetailComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly orderService = inject(OrderService);
  private readonly sse = inject(SseService);

  protected readonly steps = STEPS;
  protected readonly order = signal<OrderResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly currentStepIndex = computed(() => {
    const status = this.order()?.status;
    return status ? STEPS.findIndex((s) => s.key === status) : -1;
  });

  private sseSub: Subscription | null = null;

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
        this.startStream(id);
      },
      error: () => {
        this.error.set('Could not load order details.');
        this.loading.set(false);
      }
    });
  }

  ngOnDestroy(): void {
    this.sseSub?.unsubscribe();
  }

  payNow(orderId: string): void {
    this.orderService.pay(orderId).subscribe({
      next: (updated) => this.order.set(updated),
      error: (err) => this.error.set(err?.error?.error ?? 'Payment failed')
    });
  }

  private startStream(orderId: string): void {
    this.sseSub?.unsubscribe();
    this.sseSub = this.sse.connect<OrderSseEvent>(`/api/orders/${orderId}/stream`).subscribe((msg) => {
      if (msg.isReconnect) {
        this.orderService.getOrder(orderId).subscribe({
          next: (fresh) => this.order.set(fresh)
        });
        return;
      }
      if (msg.event === 'order-status' && msg.data) {
        this.order.update((curr) =>
          curr
            ? {
                ...curr,
                status: msg.data.status,
                paymentStatus: msg.data.paymentStatus,
                version: msg.data.version
              }
            : curr
        );
      }
    });
  }
}
