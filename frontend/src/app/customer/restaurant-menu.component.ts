import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CatalogService, MenuItemDto, RestaurantMenuResponse } from '../core/catalog.service';
import { CartService } from '../core/cart.service';

@Component({
  selector: 'app-restaurant-menu',
  imports: [RouterLink],
  template: `
    <div class="space-y-6 pb-20 sm:pb-6">
      <a routerLink="/" class="inline-flex items-center text-sm font-medium text-slate-600 hover:text-orange-600">
        ← Back to restaurants
      </a>

      @if (loading()) {
        <div class="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white"></div>
      } @else if (error()) {
        <div class="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {{ error() }}
        </div>
      } @else if (menu(); as data) {
        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div class="grid md:grid-cols-3">
            <div class="h-48 bg-slate-100 md:h-auto">
              <img [src]="data.restaurant.imageUrl" [alt]="data.restaurant.name" class="h-full w-full object-cover" />
            </div>
            <div class="flex flex-col justify-center p-6 md:col-span-2">
              <div class="flex items-center gap-3">
                <h1 class="text-2xl font-bold text-slate-900">{{ data.restaurant.name }}</h1>
                <span class="rounded-lg bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  ★ {{ data.restaurant.rating }}
                </span>
              </div>
              <p class="mt-1 text-sm text-slate-500">{{ data.restaurant.cuisine }} Cuisine</p>
            </div>
          </div>
        </div>

        @if (toast()) {
          <div
            class="rounded-xl border px-4 py-3 text-sm"
            [class]="toastIsError()
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'"
          >
            {{ toast() }}
          </div>
        }

        <div class="space-y-8">
          @for (group of data.categories; track group.category) {
            <section class="space-y-3">
              <h2 class="text-lg font-semibold text-slate-800">{{ group.category }}</h2>
              <div class="grid gap-4 sm:grid-cols-2">
                @for (item of group.items; track item.id) {
                  <div class="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div>
                      <h3 class="font-medium text-slate-900">{{ item.name }}</h3>
                      <p class="mt-0.5 text-sm font-semibold text-slate-700">₹{{ item.price }}</p>
                      @if (!item.available) {
                        <span class="mt-1 inline-block rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-500">
                          Unavailable
                        </span>
                      }
                    </div>
                    <button
                      type="button"
                      [disabled]="!item.available || addingId() === item.id"
                      (click)="addToCart(item)"
                      class="shrink-0 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                    >
                      {{ addingId() === item.id ? 'Adding...' : 'Add' }}
                    </button>
                  </div>
                }
              </div>
            </section>
          }
        </div>
      }
    </div>
  `
})
export class RestaurantMenuComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly catalog = inject(CatalogService);
  private readonly cart = inject(CartService);

  protected readonly menu = signal<RestaurantMenuResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly toast = signal<string | null>(null);
  protected readonly toastIsError = signal(false);
  protected readonly addingId = signal<string | null>(null);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.error.set('Missing restaurant ID');
      this.loading.set(false);
      return;
    }

    this.catalog.getRestaurantMenu(id).subscribe({
      next: (res) => {
        this.menu.set(res);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Could not load restaurant menu.');
        this.loading.set(false);
      }
    });
  }

  addToCart(item: MenuItemDto): void {
    this.addingId.set(item.id);
    this.toast.set(null);

    this.cart.addItem(item.id, 1).subscribe({
      next: () => {
        this.addingId.set(null);
        this.toastIsError.set(false);
        this.toast.set(`Added "${item.name}" to your cart.`);
      },
      error: (err) => {
        this.addingId.set(null);
        this.toastIsError.set(true);
        this.toast.set(err?.error?.error ?? 'Could not add item to cart.');
      }
    });
  }
}
