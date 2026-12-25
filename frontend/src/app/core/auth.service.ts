import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { toApiError } from './errors';
import type { User } from './models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly current = signal<User | null>(null);
  private loading: Promise<User | null> | null = null;

  readonly user = this.current.asReadonly();
  readonly isAdmin = computed(() => this.current()?.role === 'ADMIN');
  /** Undefined makes the resources that depend on it wait. */
  readonly oppositionId = computed(() => this.current()?.activeOppositionId ?? undefined);

  /**
   * Resolves to null when there is no session. Any other failure, such as being
   * offline, is thrown, so it is not mistaken for having signed out.
   */
  load(): Promise<User | null> {
    if (this.current()) return Promise.resolve(this.current());
    this.loading ??= firstValueFrom(this.http.get<User>('/api/auth/me'))
      .then((user) => {
        this.current.set(user);
        return user;
      })
      .catch((error: unknown) => {
        if (toApiError(error).code === 'UNAUTHENTICATED') return null;
        throw error;
      })
      .finally(() => (this.loading = null));
    return this.loading;
  }

  async login(email: string, password: string): Promise<void> {
    this.current.set(
      await firstValueFrom(this.http.post<User>('/api/auth/login', { email, password })),
    );
  }

  async register(displayName: string, email: string, password: string): Promise<void> {
    this.current.set(
      await firstValueFrom(
        this.http.post<User>('/api/auth/register', { displayName, email, password }),
      ),
    );
  }

  async update(changes: Partial<Pick<User, 'displayName' | 'activeOppositionId'>>): Promise<void> {
    this.current.set(await firstValueFrom(this.http.patch<User>('/api/auth/me', changes)));
  }

  async logout(): Promise<void> {
    await firstValueFrom(this.http.post<void>('/api/auth/logout', {}));
    this.clear();
  }

  clear(): void {
    this.current.set(null);
  }
}
