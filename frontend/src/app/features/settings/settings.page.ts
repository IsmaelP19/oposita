import { HttpClient, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { toApiError } from '../../core/errors';
import type { AccessConfig, OppositionSummary } from '../../core/models';
import { platform } from '../../core/platform';
import { type Theme, ThemeService } from '../../core/theme.service';
import { ToastService } from '../../core/toast.service';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Icon } from '../../shared/icon';
import { Empty, LoadError, Loading } from '../../shared/states';
import { CopySection } from './copy-section';

@Component({
  selector: 'app-settings-page',
  imports: [ConfirmDialog, CopySection, Empty, FormsModule, Icon, LoadError, Loading, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1 class="page-title">Ajustes</h1>

      <section class="mt-6" aria-labelledby="opposition-title">
        <h2 id="opposition-title" class="text-xl">Oposición activa</h2>
        @if (oppositions.hasValue()) {
          <div
            class="mt-3 grid grid-cols-1 gap-2.5"
            role="radiogroup"
            aria-labelledby="opposition-title"
          >
            @for (item of oppositions.value(); track item.id) {
              <label
                class="card flex cursor-pointer items-center gap-3 has-checked:border-brand has-checked:bg-brand-soft"
              >
                <input
                  type="radio"
                  name="opposition"
                  class="check"
                  [checked]="item.id === auth.oppositionId()"
                  (change)="choose(item.id)"
                />
                <span class="min-w-0 flex-1">
                  <span class="block font-semibold">{{ item.name }}</span>
                  <span class="block text-sm text-muted">
                    {{ item.organization }} · {{ item.year }}
                  </span>
                </span>
                @if (!item.isPublished) {
                  <span class="tag">Oculta</span>
                }
              </label>
            } @empty {
              <app-empty title="No hay oposiciones disponibles">
                Se crean desde el banco de preguntas.
              </app-empty>
            }
          </div>
        } @else if (oppositions.error()) {
          <app-load-error
            class="mt-3 block"
            [error]="oppositions.error()"
            (retry)="oppositions.reload()"
          />
        } @else {
          <app-loading class="mt-3 block" />
        }
      </section>

      @if (auth.isAdmin() || !platform.web) {
        <a
          [routerLink]="auth.isAdmin() ? '/admin' : '/banco'"
          class="card mt-3 flex items-center gap-3 font-semibold transition-colors hover:bg-raised"
        >
          <app-icon name="admin" class="text-brand-ink" />
          <span class="flex-1">Banco de preguntas</span>
          <app-icon name="next" class="text-muted" />
        </a>
      }

      <section class="mt-8" aria-labelledby="theme-title">
        <h2 id="theme-title" class="text-xl">Aspecto</h2>
        <div class="tabs mt-3" role="group" aria-labelledby="theme-title">
          @for (option of themes; track option.value) {
            <button
              type="button"
              class="tab"
              [class.tab-active]="theme.theme() === option.value"
              [attr.aria-pressed]="theme.theme() === option.value"
              (click)="theme.set(option.value)"
            >
              {{ option.label }}
            </button>
          }
        </div>
      </section>

      @if (platform.web) {
        <section class="mt-8" aria-labelledby="install-title">
          <h2 id="install-title" class="text-xl">Instalar en el móvil</h2>
          <p class="mt-1.5 text-muted">
            En iPhone, abre Oposita en Safari, toca Compartir y elige «Añadir a pantalla de inicio».
            En Android, abre el menú de Chrome y elige «Instalar aplicación».
          </p>
        </section>
      }

      @if (auth.isAdmin() || !platform.web) {
        <app-copy-section class="mt-8 block" (restored)="refresh()" />
      }

      @if (auth.oppositionId()) {
        <section class="mt-8" aria-labelledby="reset-title">
          <h2 id="reset-title" class="text-xl">Empezar de cero</h2>
          <p class="mt-1.5 text-muted">
            Borra tus tests, estadísticas y repasos de la oposición activa. Se conservan las
            preguntas, tus favoritas y la fecha de examen.
          </p>
          <button
            type="button"
            class="btn btn-danger mt-3 w-full sm:w-auto"
            [disabled]="resetting()"
            (click)="resetProgress()"
          >
            <app-icon name="trash" /> {{ resetting() ? 'Borrando…' : 'Borrar mi progreso' }}
          </button>
        </section>
      }

      @if (access.hasValue() && !access.value().fixedUser) {
        <section class="mt-8" aria-labelledby="password-title">
          <h2 id="password-title" class="text-xl">Contraseña</h2>
          <form class="card mt-3 space-y-4" (ngSubmit)="changePassword()">
            <input
              type="email"
              name="username"
              autocomplete="username"
              class="hidden"
              [value]="auth.user()?.email"
              readonly
            />
            <div>
              <label class="label" for="current">Contraseña actual</label>
              <input
                id="current"
                name="current"
                type="password"
                class="field"
                autocomplete="current-password"
                required
                [(ngModel)]="currentPassword"
              />
            </div>
            <div>
              <label class="label" for="new">Contraseña nueva</label>
              <input
                id="new"
                name="new"
                type="password"
                class="field"
                autocomplete="new-password"
                required
                [(ngModel)]="newPassword"
              />
              <p class="hint">
                Al menos 10 caracteres. Se cerrará la sesión en tus otros dispositivos.
              </p>
            </div>
            @if (passwordError()) {
              <p role="alert" class="notice bg-bad-soft text-bad-ink">{{ passwordError() }}</p>
            }
            <button
              type="submit"
              class="btn btn-secondary w-full sm:w-auto"
              [disabled]="newPassword().length < 10 || !currentPassword()"
            >
              Cambiar contraseña
            </button>
          </form>
        </section>

        <div
          class="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5"
        >
          <p class="min-w-0 truncate text-sm text-muted">{{ auth.user()?.email }}</p>
          <button type="button" class="btn btn-danger" (click)="logout()">
            <app-icon name="logout" /> Cerrar sesión
          </button>
        </div>
      }

      <app-confirm-dialog
        #confirmReset
        heading="¿Borrar todo tu progreso?"
        confirmLabel="Borrar mi progreso"
        [danger]="true"
      >
        Perderás todos tus tests, también el que tengas a medias, las estadísticas y los repasos. No
        se puede deshacer.
        @if (auth.isAdmin() || !platform.web) {
          Si combinas el Mac y el iPhone, se borrarán en los dos.
        }
      </app-confirm-dialog>
    </div>
  `,
})
export class SettingsPage {
  protected readonly auth = inject(AuthService);
  protected readonly platform = platform;
  protected readonly theme = inject(ThemeService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly themes: { value: Theme; label: string }[] = [
    { value: 'system', label: 'Automático' },
    { value: 'light', label: 'Claro' },
    { value: 'dark', label: 'Oscuro' },
  ];
  protected readonly oppositions = httpResource<OppositionSummary[]>(() => '/api/oppositions');
  protected readonly access = httpResource<AccessConfig>(() => '/api/auth/config');
  protected readonly resetting = signal(false);
  private readonly confirmReset = viewChild.required<ConfirmDialog>('confirmReset');
  protected readonly currentPassword = signal('');
  protected readonly newPassword = signal('');
  protected readonly passwordError = signal('');

  protected async choose(activeOppositionId: string): Promise<void> {
    try {
      await this.auth.update({ activeOppositionId });
      this.toast.info('Oposición activa cambiada.');
    } catch (error) {
      this.toast.error(toApiError(error).message);
    }
  }

  /** A copy may bring other oppositions. */
  protected async refresh(): Promise<void> {
    this.oppositions.reload();
    try {
      await this.auth.update({});
    } catch (error) {
      this.toast.error(toApiError(error).message);
    }
  }

  protected async resetProgress(): Promise<void> {
    const id = this.auth.oppositionId();
    if (!id || this.resetting() || !(await this.confirmReset().ask())) return;
    this.resetting.set(true);
    try {
      await firstValueFrom(this.http.delete(`/api/oppositions/${id}/progress`));
      this.toast.info('Progreso borrado. Empiezas de cero.');
    } catch (error) {
      this.toast.error(toApiError(error).message);
    } finally {
      this.resetting.set(false);
    }
  }

  protected async changePassword(): Promise<void> {
    this.passwordError.set('');
    try {
      await firstValueFrom(
        this.http.post('/api/auth/change-password', {
          currentPassword: this.currentPassword(),
          newPassword: this.newPassword(),
        }),
      );
      this.currentPassword.set('');
      this.newPassword.set('');
      this.toast.info('Contraseña cambiada.');
    } catch (error) {
      this.passwordError.set(toApiError(error).message);
    }
  }

  protected async logout(): Promise<void> {
    try {
      await this.auth.logout();
      await this.router.navigate(['/entrar']);
    } catch (error) {
      this.toast.error(toApiError(error).message);
    }
  }
}
