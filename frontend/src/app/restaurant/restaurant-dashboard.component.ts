import { Component, inject } from '@angular/core';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-restaurant-dashboard',
  template: `
    <div class="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
      <h1 class="text-2xl font-bold text-slate-900">Restaurant Owner Dashboard</h1>
      <p class="mt-2 text-sm text-slate-600">
        Signed in as <span class="font-semibold">{{ auth.session()?.name }}</span>
        ({{ auth.session()?.email }}).
      </p>
      <p class="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
        The live Kanban board, SSE order stream, and menu availability toggles will be built in Phases 3 & 4.
      </p>
    </div>
  `
})
export class RestaurantDashboardComponent {
  protected readonly auth = inject(AuthService);
}
