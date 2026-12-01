import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

export type UserRole = 'CUSTOMER' | 'RESTAURANT_OWNER';

export interface AuthResponse {
  token: string;
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  restaurantId: string | null;
}

export interface AuthSession {
  token: string;
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  restaurantId: string | null;
}

const STORAGE_KEY = 'foodit_auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly sessionSignal = signal<AuthSession | null>(this.loadFromStorage());

  readonly session = this.sessionSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.sessionSignal() !== null);
  readonly role = computed(() => this.sessionSignal()?.role ?? null);
  readonly token = computed(() => this.sessionSignal()?.token ?? null);

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/login', { email, password }).pipe(
      tap((res) => this.saveSession(res))
    );
  }

  register(name: string, email: string, password: string, role: UserRole): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/register', { name, email, password, role }).pipe(
      tap((res) => this.saveSession(res))
    );
  }

  logout(): void {
    this.sessionSignal.set(null);
    localStorage.removeItem(STORAGE_KEY);
    this.router.navigate(['/login']);
  }

  redirectByRole(): void {
    const currentRole = this.role();
    if (currentRole === 'RESTAURANT_OWNER') {
      this.router.navigate(['/restaurant']);
    } else {
      this.router.navigate(['/']);
    }
  }

  private saveSession(res: AuthResponse): void {
    const session: AuthSession = {
      token: res.token,
      userId: res.userId,
      name: res.name,
      email: res.email,
      role: res.role,
      restaurantId: res.restaurantId
    };
    this.sessionSignal.set(session);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  }

  private loadFromStorage(): AuthSession | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as AuthSession) : null;
    } catch {
      return null;
    }
  }
}
