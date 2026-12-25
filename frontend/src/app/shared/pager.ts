import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import type { Page } from '../core/models';
import { Icon } from './icon';

@Component({
  selector: 'app-pager',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (pageCount() > 1) {
      <nav class="mt-4 flex items-center justify-center gap-3" aria-label="Paginación">
        <button
          type="button"
          class="btn-icon"
          aria-label="Página anterior"
          [disabled]="page() <= 1"
          (click)="page.set(page() - 1)"
        >
          <app-icon name="back" />
        </button>
        <span class="tabular text-sm text-muted">{{ page() }} de {{ pageCount() }}</span>
        <button
          type="button"
          class="btn-icon"
          aria-label="Página siguiente"
          [disabled]="page() >= pageCount()"
          (click)="page.set(page() + 1)"
        >
          <app-icon name="next" />
        </button>
      </nav>
    }
  `,
})
export class Pager {
  readonly data = input.required<Page<unknown>>();
  readonly page = model.required<number>();
  protected readonly pageCount = computed(() =>
    Math.ceil(this.data().total / this.data().pageSize),
  );
}
