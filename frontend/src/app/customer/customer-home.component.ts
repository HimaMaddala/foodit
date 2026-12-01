import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CatalogService, RestaurantDto } from '../core/catalog.service';

@Component({
  selector: 'app-customer-home',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="space-y-6">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">Explore Restaurants</h1>
          <p class="text-sm text-slate-500">Pick a spot and build your order.</p>
        </div>

        <div class="w-full sm:w-80">
          <input
            type="search"
            [(ngModel)]="search"
            (ngModelChange)="loadRestaurants()"
            placeholder="Search restaurants or cuisines..."
            class="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm shadow-xs focus:border-orange-500 focus:ring-2 focus:ring-orange-200 focus:outline-none"
          />
        </div>
      </div>

      <div class="flex flex-wrap gap-2">
        @for (cuisine of cuisines; track cuisine) {
          <button
            type="button"
            (click)="selectCuisine(cuisine)"
            class="rounded-full px-4 py-1.5 text-sm font-medium transition"
            [class]="selectedCuisine() === cuisine
              ? 'bg-orange-600 text-white shadow-xs'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'"
          >
            {{ cuisine }}
          </button>
        }
      </div>

      @if (loading()) {
        <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          @for (item of [1, 2, 3]; track item) {
            <div class="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white"></div>
          }
        </div>
      } @else if (error()) {
        <div class="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {{ error() }}
        </div>
      } @else if (restaurants().length === 0) {
        <div class="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p class="text-base font-medium text-slate-700">No restaurants match your filter.</p>
          <p class="mt-1 text-sm text-slate-500">Try clearing the search or picking another cuisine.</p>
        </div>
      } @else {
        <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          @for (r of restaurants(); track r.id) {
            <a
              [routerLink]="['/restaurants', r.id]"
              class="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div class="aspect-video w-full overflow-hidden bg-slate-100">
                <img
                  [src]="r.imageUrl"
                  [alt]="r.name"
                  class="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
              </div>
              <div class="p-4">
                <div class="flex items-start justify-between gap-2">
                  <h2 class="text-lg font-semibold text-slate-900 group-hover:text-orange-600">
                    {{ r.name }}
                  </h2>
                  <span class="shrink-0 rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                    ★ {{ r.rating }}
                  </span>
                </div>
                <p class="mt-1 text-sm text-slate-500">{{ r.cuisine }}</p>
              </div>
            </a>
          }
        </div>
      }
    </div>
  `
})
export class CustomerHomeComponent implements OnInit {
  private readonly catalog = inject(CatalogService);

  protected readonly cuisines = ['All', 'Indian', 'Italian', 'Asian'];
  protected readonly selectedCuisine = signal('All');
  protected readonly restaurants = signal<RestaurantDto[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  search = '';

  ngOnInit(): void {
    this.loadRestaurants();
  }

  selectCuisine(cuisine: string): void {
    this.selectedCuisine.set(cuisine);
    this.loadRestaurants();
  }

  loadRestaurants(): void {
    this.loading.set(true);
    this.error.set(null);
    this.catalog.listRestaurants(this.search, this.selectedCuisine()).subscribe({
      next: (page) => {
        this.restaurants.set(page.content);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Could not load restaurants. Please try again.');
        this.loading.set(false);
      }
    });
  }
}
