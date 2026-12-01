import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="mx-auto mt-10 max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 class="text-2xl font-bold text-slate-900">Sign in to Foodit</h1>
      <p class="mt-1 text-sm text-slate-500">Order food or manage your restaurant kitchen.</p>

      @if (error()) {
        <div class="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {{ error() }}
        </div>
      }

      <form class="mt-6 space-y-4" (ngSubmit)="submit()">
        <div>
          <label class="block text-sm font-medium text-slate-700" for="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            required
            [(ngModel)]="email"
            placeholder="you@example.com"
            class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:ring-2 focus:ring-orange-200 focus:outline-none"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700" for="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            required
            [(ngModel)]="password"
            placeholder="••••••••"
            class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:ring-2 focus:ring-orange-200 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          [disabled]="loading()"
          class="w-full rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:opacity-50"
        >
          {{ loading() ? 'Signing in...' : 'Sign in' }}
        </button>
      </form>

      <div class="mt-6 border-t border-slate-100 pt-4">
        <p class="text-xs font-medium uppercase tracking-wider text-slate-400">Quick Demo Accounts</p>
        <div class="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            (click)="fillDemo('customer@foodit.dev')"
            class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            Demo Customer
          </button>
          <button
            type="button"
            (click)="fillDemo('owner1@foodit.dev')"
            class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            Demo Owner
          </button>
        </div>
      </div>

      <p class="mt-6 text-center text-sm text-slate-600">
        New here?
        <a routerLink="/register" class="font-semibold text-orange-600 hover:text-orange-700">Create an account</a>
      </p>
    </div>
  `
})
export class LoginComponent {
  private readonly auth = inject(AuthService);

  email = '';
  password = '';
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  fillDemo(demoEmail: string): void {
    this.email = demoEmail;
    this.password = 'password123';
    this.submit();
  }

  submit(): void {
    if (!this.email || !this.password) return;
    this.loading.set(true);
    this.error.set(null);

    this.auth.login(this.email, this.password).subscribe({
      next: () => {
        this.loading.set(false);
        this.auth.redirectByRole();
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err?.error?.error ?? 'Invalid email or password');
      }
    });
  }
}
