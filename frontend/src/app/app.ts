import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { ThemeService } from './core/theme.service';
import { ToastService } from './core/toast.service';
import { Icon } from './shared/icon';

@Component({
  selector: 'app-root',
  imports: [Icon, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <router-outlet />

    <div
      class="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-50 flex justify-center px-4"
      aria-live="polite"
    >
      @if (toasts.toast(); as toast) {
        <div
          class="enter pointer-events-auto flex max-w-md items-center gap-3 rounded-xl bg-ink py-1.5 pr-1.5 pl-4 text-sm text-bg shadow-lg"
        >
          @if (toast.kind === 'error') {
            <app-icon name="alert" />
          }
          <span class="py-1.5">{{ toast.message }}</span>
          @if (toast.action; as action) {
            <button
              type="button"
              class="min-h-10 rounded-lg px-3 font-bold underline"
              (click)="action.run()"
            >
              {{ action.label }}
            </button>
          }
          <button
            type="button"
            class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg"
            aria-label="Cerrar aviso"
            (click)="toasts.dismiss()"
          >
            <app-icon name="close" />
          </button>
        </div>
      }
    </div>
  `,
})
export class App {
  protected readonly toasts = inject(ToastService);

  constructor() {
    // Created here so that the theme follows the system on every page.
    inject(ThemeService);
    inject(SwUpdate).versionUpdates.subscribe((event) => {
      if (event.type === 'VERSION_READY') {
        this.toasts.show({
          kind: 'info',
          message: 'Hay una versión nueva de Oposita.',
          action: { label: 'Actualizar', run: () => location.reload() },
        });
      }
    });
  }
}
