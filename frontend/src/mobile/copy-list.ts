import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import type { CopyOrigin, FoundCopy } from '../../../backend/src/local/backup';
import { BackupService } from './backup.service';

/** The copies found in the folder, to choose one. */
@Component({
  selector: 'app-copy-list',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="grid grid-cols-1 gap-2.5">
      @for (item of copies(); track item.origin) {
        <li class="card">
          <h3 class="font-semibold">{{ names()[item.origin] }}</h3>
          <p class="mt-0.5 text-sm text-muted">
            {{ item.exportedAt | date: "d 'de' MMMM, H:mm" }} · {{ item.questions }} preguntas ·
            {{ item.tests }} {{ item.tests === 1 ? 'test' : 'tests' }}
          </p>
          <button
            type="button"
            class="btn mt-3 w-full"
            [class]="$first && recommend() ? 'btn-primary' : 'btn-secondary'"
            [disabled]="disabled()"
            [attr.aria-label]="'Usar la ' + names()[item.origin]"
            (click)="chosen.emit(item)"
          >
            Usar esta copia
          </button>
        </li>
      }
    </ul>
    @for (problem of problems(); track problem) {
      <p class="notice mt-2.5 bg-warn-soft text-sm break-words text-warn-ink">{{ problem }}</p>
    }
  `,
  host: { class: 'block' },
})
export class CopyList {
  readonly copies = input.required<FoundCopy[]>();
  readonly problems = input.required<string[]>();
  readonly disabled = input(false);
  /** Highlights the first one. */
  readonly recommend = input(false);
  readonly chosen = output<FoundCopy>();
  private readonly backup = inject(BackupService);
  protected readonly names = computed<Record<CopyOrigin, string>>(() => ({
    own: `Copia del ${this.backup.deviceName()}`,
    mac: 'Copia del Mac',
    sibling: `Copia del ${this.backup.siblingName()}`,
    previous: `Copia anterior del ${this.backup.deviceName()}`,
    beforeMerge: 'Copia de antes de combinar',
  }));
}
