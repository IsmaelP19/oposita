import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ProgressTotals } from '../core/models';

/** How the question bank splits by progress. Always shows its legend. */
@Component({
  selector: 'app-bank-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
      @for (part of parts(); track part.label) {
        @if (part.count > 0) {
          <div
            class="min-w-1 {{ part.color }}"
            [style.flex-grow]="part.count"
            [title]="part.label + ': ' + part.count"
          ></div>
        }
      }
    </div>
    <ul class="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:flex sm:flex-wrap sm:gap-x-6">
      @for (part of parts(); track part.label) {
        <li class="flex items-center gap-2">
          <span class="size-2.5 shrink-0 rounded-sm {{ part.color }}" aria-hidden="true"></span>
          <span class="text-muted">{{ part.label }}</span>
          <span class="tabular ml-auto font-semibold sm:ml-0">{{ part.count }}</span>
        </li>
      }
    </ul>
  `,
  host: { class: 'block' },
})
export class BankProgress {
  readonly totals = input.required<ProgressTotals>();
  protected readonly parts = computed(() => {
    const totals = this.totals();
    return [
      { label: 'Acertadas', count: totals.correctCount, color: 'bg-good' },
      { label: 'Consolidadas', count: totals.consolidatedCount, color: 'bg-brand' },
      { label: 'Falladas', count: totals.failedCount, color: 'bg-bad' },
      { label: 'Nuevas', count: totals.newCount, color: 'bg-control/35' },
    ];
  });
}
