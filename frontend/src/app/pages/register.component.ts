import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService, UserRole } from '../core/auth.service';

@Component({
  selector: 'app-register',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="mx-auto mt-10 max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 class="text-2xl font-bold text-slate-900">Create your account</h1>
      <p class="mt-1 text-sm text-slate-500">Join Foodit to order fresh meals.</p>

      @if (error()) {
        <div class="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {{ error() }}
        </div>
      }

      <form class="mt-6 space-y-4" (ngSubmit)="submit()">
        <div>
          <label class="block text-sm font-medium text-slate-700" for="name">Full Name</label>
          <input
            id="name"
            name="name"
            type="text"
            required
            [(ngModel)]="name"
            placeholder="Alex Rivera"
            class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:ring-2 focus:ring-orange-200 focus:outline-none"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700" for="regEmail">Email</label>
          <input
            id="regEmail"
            name="email"
            type="email"
            required
            [(ngModel)]="email"
            placeholder="you@example.com"
            class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:ring-2 focus:ring-orange-200 focus:outline-none"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700" for="regPassword">Password</label>
          <input
            id="regPassword"
            name="password"
            type="password"
            required
            minlength="6"
            [(ngModel)]="password"
            placeholder="At least 6 characters"
            class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:ring-2 focus:ring-orange-200 focus:outline-none"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700" for="role">Account Type</label>
          <select
            id="role"
            name="role"
            [(ngModel)]="role"
            class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:ring-2 focus:ring-orange-200 focus:outline-none"
          >
            <option value="CUSTOMER">Customer</option>
            <option value="RESTAURANT_OWNER">Restaurant Owner</option>
          </select>
        </div>

        <button
          type="submit"
          [disabled]="loading()"
          class="w-full rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:opacity-50"
        >
          {{ loading() ? 'Creating account...' : 'Create account' }}
        </button>
      </form>

      <p class="mt-6 text-center text-sm text-slate-600">
        Already have an account?
        <a routerLink="/login" class="font-semibold text-orange-600 hover:text-orange-700">Sign in</a>
      </p>
    </div>
  `
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);

  name = '';
  email = '';
  password = '';
  role: UserRole = 'CUSTOMER';
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  submit(): void {
    if (!this.name || !this.email || !this.password) return;
    this.loading.set(true);
    this.error.set(null);

    this.auth.register(this.name, this.email, this.password, this.role).subscribe({
      next: () => {
        this.loading.set(false);
        this.auth.redirectByRole();
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err?.error?.error ?? 'Could not create account');
      }
    });
  }
}
