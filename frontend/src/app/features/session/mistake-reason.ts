import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, model, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { toApiError } from '../../core/errors';
import { MISTAKE_LABELS } from '../../core/labels';
import type { MistakeReason } from '../../core/models';
import { ToastService } from '../../core/toast.service';

/** Asks why an answer was wrong. It is optional and can be changed later. */
@Component({
  selector: 'app-mistake-reason',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="text-sm font-semibold">¿Por qué la has fallado?</p>
    <div class="mt-2 flex flex-wrap gap-2" role="group" aria-label="Motivo del fallo">
      @for (option of options; track option.value) {
        <button
          type="button"
          class="btn btn-small min-h-11 border"
          [class]="
            reason() === option.value ? 'border-brand bg-brand-soft' : 'border-line hover:bg-raised'
          "
          [attr.aria-pressed]="reason() === option.value"
          [disabled]="saving()"
          (click)="choose(option.value)"
        >
          {{ option.label }}
        </button>
      }
    </div>
  `,
  host: { class: 'block' },
})
export class MistakeReasonPicker {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);

  readonly sessionId = input.required<string>();
  /** Of the question in the test, not in the bank. */
  readonly questionId = input.required<string>();
  readonly reason = model.required<MistakeReason | null>();

  protected readonly saving = signal(false);
  protected readonly options = (Object.keys(MISTAKE_LABELS) as MistakeReason[]).map((value) => ({
    value,
    label: MISTAKE_LABELS[value],
  }));

  /** The same one again removes it. */
  protected async choose(value: MistakeReason): Promise<void> {
    const reason = this.reason() === value ? null : value;
    this.saving.set(true);
    try {
      await firstValueFrom(
        this.http.put<void>(
          `/api/sessions/${this.sessionId()}/questions/${this.questionId()}/mistake-reason`,
          { reason },
        ),
      );
      this.reason.set(reason);
    } catch (error) {
      this.toast.error(toApiError(error).message);
    } finally {
      this.saving.set(false);
    }
  }
}
