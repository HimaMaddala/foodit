import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Subscription } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { MenuItemDto } from '../core/catalog.service';
import { OrderStatus } from '../core/order.service';
import { RestaurantDashboardService, RestaurantOrderDto } from '../core/restaurant-dashboard.service';
import { SseService } from '../core/sse.service';

@Component({
  selector: 'app-restaurant-dashboard',
  imports: [DatePipe],
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Kitchen Dashboard</h1>
          <p class="text-sm text-slate-500">
            {{ auth.session()?.name }} ·
            <span class="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
              <span class="h-2 w-2 rounded-full bg-emerald-500"></span>
              Live SSE connected
            </span>
          </p>
        </div>

        <div class="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            (click)="activeTab.set('orders')"
            class="rounded-lg px-4 py-1.5 text-sm font-semibold transition"
            [class]="activeTab() === 'orders' ? 'bg-orange-600 text-white' : 'text-slate-600 hover:bg-slate-50'"
          >
            Orders Board ({{ orders().length }})
          </button>
          <button
            type="button"
            (click)="activeTab.set('menu')"
            class="rounded-lg px-4 py-1.5 text-sm font-semibold transition"
            [class]="activeTab() === 'menu' ? 'bg-orange-600 text-white' : 'text-slate-600 hover:bg-slate-50'"
          >
            Menu Items ({{ menuItems().length }})
          </button>
        </div>
      </div>

      @if (error()) {
        <div class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {{ error() }}
        </div>
      }

      @if (activeTab() === 'orders') {
        @if (loadingOrders()) {
          <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            @for (col of [1, 2, 3, 4]; track col) {
              <div class="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white"></div>
            }
          </div>
        } @else {
          <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            @for (col of columns(); track col.title) {
              <div class="flex flex-col rounded-2xl border border-slate-200 bg-slate-100/70 p-3">
                <div class="mb-3 flex items-center justify-between px-1">
                  <h2 class="text-sm font-bold uppercase tracking-wider text-slate-700">{{ col.title }}</h2>
                  <span class="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700 shadow-2xs">
                    {{ col.orders.length }}
                  </span>
                </div>

                <div class="space-y-3">
                  @if (col.orders.length === 0) {
                    <div class="rounded-xl border border-dashed border-slate-300 bg-white/60 p-6 text-center text-xs text-slate-400">
                      No orders
                    </div>
                  } @else {
                    @for (order of col.orders; track order.orderId) {
                      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
                        <div class="flex items-center justify-between gap-2">
                          <span class="font-mono text-xs font-semibold text-slate-500">
                            #{{ order.orderId.slice(0, 8) }}
                          </span>
                          <span
                            class="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                            [class]="badgeClass(order.status)"
                          >
                            {{ order.status }}
                          </span>
                        </div>

                        <div class="space-y-1 text-xs text-slate-700">
                          @for (item of order.items; track item.menuItemId) {
                            <div class="flex justify-between">
                              <span>{{ item.quantity }}× {{ item.name }}</span>
                              <span>₹{{ item.price * item.quantity }}</span>
                            </div>
                          }
                        </div>

                        <div class="flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
                          <span class="text-slate-400">{{ order.updatedAt | date:'shortTime' }}</span>
                          <span class="text-sm font-bold text-slate-900">₹{{ order.totalAmount }}</span>
                        </div>

                        @if (order.status === 'PLACED') {
                          <div class="grid grid-cols-2 gap-2 pt-1">
                            <button
                              type="button"
                              [disabled]="busyOrderId() === order.orderId"
                              (click)="transition(order.orderId, 'ACCEPTED')"
                              class="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              [disabled]="busyOrderId() === order.orderId"
                              (click)="transition(order.orderId, 'REJECTED')"
                              class="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </div>
                        } @else if (order.status === 'ACCEPTED') {
                          <button
                            type="button"
                            [disabled]="busyOrderId() === order.orderId"
                            (click)="transition(order.orderId, 'PREPARING')"
                            class="w-full rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
                          >
                            Start Preparing
                          </button>
                        } @else if (order.status === 'PREPARING') {
                          <button
                            type="button"
                            [disabled]="busyOrderId() === order.orderId"
                            (click)="transition(order.orderId, 'READY')"
                            class="w-full rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            Mark Ready
                          </button>
                        } @else if (order.status === 'READY') {
                          <button
                            type="button"
                            [disabled]="busyOrderId() === order.orderId"
                            (click)="transition(order.orderId, 'DELIVERED')"
                            class="w-full rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            Delivered
                          </button>
                        }
                      </div>
                    }
                  }
                </div>
              </div>
            }
          </div>
        }
      } @else {
        <div class="rounded-2xl border border-slate-200 bg-white shadow-xs divide-y divide-slate-100">
          @for (item of menuItems(); track item.id) {
            <div class="flex items-center justify-between gap-4 p-4">
              <div>
                <p class="font-semibold text-slate-900">{{ item.name }}</p>
                <p class="text-xs text-slate-500">{{ item.category }} · ₹{{ item.price }}</p>
              </div>
              <button
                type="button"
                (click)="toggleAvailability(item)"
                class="rounded-full px-4 py-1.5 text-xs font-semibold transition"
                [class]="item.available
                  ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300'"
              >
                {{ item.available ? 'Available' : 'Unavailable' }}
              </button>
            </div>
          }
        </div>
      }
    </div>
  `
})
export class RestaurantDashboardComponent implements OnInit, OnDestroy {
  protected readonly auth = inject(AuthService);
  private readonly dashboard = inject(RestaurantDashboardService);
  private readonly sse = inject(SseService);

  protected readonly activeTab = signal<'orders' | 'menu'>('orders');
  protected readonly orders = signal<RestaurantOrderDto[]>([]);
  protected readonly menuItems = signal<MenuItemDto[]>([]);
  protected readonly loadingOrders = signal(true);
  protected readonly busyOrderId = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly columns = computed(() => {
    const all = this.orders();
    return [
      { title: 'New', orders: all.filter((o) => o.status === 'PLACED') },
      { title: 'Preparing', orders: all.filter((o) => o.status === 'ACCEPTED' || o.status === 'PREPARING') },
      { title: 'Ready', orders: all.filter((o) => o.status === 'READY') },
      { title: 'Completed', orders: all.filter((o) => o.status === 'DELIVERED' || o.status === 'REJECTED') }
    ];
  });

  private sseSub: Subscription | null = null;

  ngOnInit(): void {
    this.loadOrders();
    this.loadMenu();
    this.startStream();
  }

  ngOnDestroy(): void {
    this.sseSub?.unsubscribe();
  }

  transition(orderId: string, nextStatus: OrderStatus): void {
    this.busyOrderId.set(orderId);
    this.error.set(null);
    this.dashboard.updateOrderStatus(orderId, nextStatus).subscribe({
      next: () => {
        this.busyOrderId.set(null);
      },
      error: (err) => {
        this.busyOrderId.set(null);
        this.error.set(err?.error?.error ?? 'Could not update order status.');
      }
    });
  }

  toggleAvailability(item: MenuItemDto): void {
    this.error.set(null);
    this.dashboard.toggleMenuItem(item.id, !item.available).subscribe({
      next: (updated) => {
        this.menuItems.update((list) => list.map((m) => (m.id === updated.id ? updated : m)));
      },
      error: () => this.error.set('Could not update menu item availability.')
    });
  }

  badgeClass(status: OrderStatus): string {
    switch (status) {
      case 'DELIVERED':
        return 'bg-emerald-100 text-emerald-800';
      case 'REJECTED':
        return 'bg-red-100 text-red-800';
      case 'READY':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-orange-100 text-orange-800';
    }
  }

  private loadOrders(): void {
    this.dashboard.listOrders().subscribe({
      next: (list) => {
        this.orders.set(list);
        this.loadingOrders.set(false);
      },
      error: () => {
        this.error.set('Could not load restaurant orders.');
        this.loadingOrders.set(false);
      }
    });
  }

  private loadMenu(): void {
    this.dashboard.listMenuItems().subscribe({
      next: (items) => this.menuItems.set(items),
      error: () => {}
    });
  }

  private startStream(): void {
    this.sseSub?.unsubscribe();
    this.sseSub = this.sse.connect<RestaurantOrderDto>('/api/restaurant/orders/stream').subscribe((msg) => {
      if (msg.isReconnect) {
        this.loadOrders();
        return;
      }
      if (msg.event === 'restaurant-order' && msg.data) {
        this.upsertOrder(msg.data);
      }
    });
  }

  private upsertOrder(incoming: RestaurantOrderDto): void {
    this.orders.update((list) => {
      const idx = list.findIndex((o) => o.orderId === incoming.orderId);
      if (idx === -1) {
        return [incoming, ...list];
      }
      if (incoming.version < list[idx].version) {
        return list;
      }
      const next = [...list];
      next[idx] = incoming;
      return next;
    });
  }
}
