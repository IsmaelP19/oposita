import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { toApiError } from '../core/errors';
import { Icon, type IconName } from './icon';

@Component({
  selector: 'app-loading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="status" class="space-y-4">
      <span class="sr-only">Cargando…</span>
      @for (height of ['h-28', 'h-44', 'h-32']; track height) {
        <div class="animate-pulse rounded-2xl bg-raised {{ height }}"></div>
      }
    </div>
  `,
})
export class Loading {}

@Component({
  selector: 'app-load-error',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="alert" class="card flex flex-col items-center gap-3 py-10 text-center">
      <app-icon name="alert" class="size-8 text-bad-ink" />
      <p class="max-w-sm">{{ message() }}</p>
      <button type="button" class="btn btn-secondary" (click)="retry.emit()">Reintentar</button>
    </div>
  `,
})
export class LoadError {
  readonly error = input.required<unknown>();
  readonly retry = output<void>();
  protected readonly message = computed(() => toApiError(this.error()).message);
}

@Component({
  selector: 'app-empty',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-center gap-2 px-4 py-10 text-center">
      <span
        class="mb-1 inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-ink"
      >
        <app-icon [name]="icon()" class="size-6" />
      </span>
      <p class="font-semibold">{{ title() }}</p>
      <p class="max-w-sm text-sm text-muted"><ng-content /></p>
    </div>
  `,
})
export class Empty {
  readonly icon = input<IconName>('sheet');
  readonly title = input.required<string>();
}
