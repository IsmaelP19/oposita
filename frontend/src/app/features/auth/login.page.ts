import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import type { AccessConfig } from '../../core/models';
import { toApiError } from '../../core/errors';
import { Logo } from '../../layout/logo';
import { ThemeToggle } from '../../shared/theme-toggle';

@Component({
  selector: 'app-login-page',
  imports: [FormsModule, Logo, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
      <div class="mb-8 flex items-center justify-between">
        <app-logo />
        <app-theme-toggle />
      </div>
      <h1 class="text-3xl">{{ registering() ? 'Crea tu cuenta' : 'Sigue donde lo dejaste' }}</h1>
      <p class="mt-2 text-muted">
        {{
          registering()
            ? 'Tu progreso se guardará en todos tus dispositivos.'
            : 'Entra para continuar preparando tu oposición.'
        }}
      </p>

      <form class="mt-7 space-y-4" (ngSubmit)="submit()">
        @if (registering()) {
          <div>
            <label class="label" for="name">Nombre</label>
            <input
              id="name"
              name="name"
              class="field"
              autocomplete="name"
              required
              maxlength="80"
              [(ngModel)]="name"
            />
          </div>
        }
        <div>
          <label class="label" for="email">Correo electrónico</label>
          <input
            id="email"
            name="email"
            type="email"
            class="field"
            autocomplete="username"
            inputmode="email"
            autocapitalize="none"
            required
            [(ngModel)]="email"
          />
        </div>
        <div>
          <label class="label" for="password">Contraseña</label>
          <input
            id="password"
            name="password"
            type="password"
            class="field"
            [autocomplete]="registering() ? 'new-password' : 'current-password'"
            required
            [(ngModel)]="password"
          />
          @if (registering()) {
            <p class="hint">Al menos 10 caracteres.</p>
          }
        </div>
        @if (error()) {
          <p role="alert" class="notice bg-bad-soft text-bad-ink">{{ error() }}</p>
        }
        <button type="submit" class="btn btn-primary w-full" [disabled]="busy()">
          {{ busy() ? 'Un momento…' : registering() ? 'Crear cuenta' : 'Entrar' }}
        </button>
      </form>

      @if (config.hasValue() && config.value().registrationEnabled) {
        <button type="button" class="btn btn-quiet mt-3" (click)="registering.set(!registering())">
          {{ registering() ? 'Ya tengo cuenta' : 'Crear una cuenta' }}
        </button>
      }
    </main>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Query parameter: page to return to. */
  readonly volver = input<string>();

  protected readonly config = httpResource<AccessConfig>(() => '/api/auth/config');
  protected readonly registering = signal(false);
  protected readonly name = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor() {
    effect(() => {
      if (this.config.hasValue() && this.config.value().fixedUser) {
        void this.router.navigateByUrl('/', { replaceUrl: true });
      }
    });
  }

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      if (this.registering()) {
        await this.auth.register(this.name(), this.email(), this.password());
      } else {
        await this.auth.login(this.email(), this.password());
      }
      const target = this.volver();
      // Internal paths only.
      await this.router.navigateByUrl(target && /^\/(?!\/)/.test(target) ? target : '/');
    } catch (error) {
      this.error.set(toApiError(error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
