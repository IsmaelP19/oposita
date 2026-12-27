import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  linkedSignal,
  model,
  signal,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { toApiError } from '../../core/errors';
import { platform } from '../../core/platform';
import { ToastService } from '../../core/toast.service';

/** Tells whoever manages the bank that a question, or a card, is wrong. */
@Component({
  selector: 'app-report-question',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (reported()) {
      <p role="status" class="mt-3 text-sm text-muted">
        Has avisado de que está mal.
        {{
          platform.web
            ? 'Queda pendiente de revisar.'
            : 'Lo verás en «Banco de preguntas» del Mac cuando se sumen los avances.'
        }}
      </p>
      <button
        type="button"
        class="btn btn-quiet btn-small -ml-3"
        [disabled]="busy()"
        (click)="withdraw()"
      >
        Quitar el aviso
      </button>
    } @else if (writing()) {
      <form class="mt-3" (submit)="$event.preventDefault(); report(note.value)">
        <label class="label" [for]="'report-' + questionId()">¿Qué está mal? (opcional)</label>
        <textarea
          #note
          class="field"
          rows="2"
          maxlength="500"
          placeholder="La correcta es otra, la ley ha cambiado…"
          [id]="'report-' + questionId()"
        ></textarea>
        <div class="mt-2 flex flex-wrap gap-2">
          <button type="submit" class="btn btn-primary btn-small" [disabled]="busy()">
            Guardar aviso
          </button>
          <button
            type="button"
            class="btn btn-secondary btn-small"
            [disabled]="busy()"
            (click)="writing.set(false)"
          >
            Cancelar
          </button>
        </div>
      </form>
    } @else {
      <button type="button" class="btn btn-quiet btn-small mt-2 -ml-3" (click)="writing.set(true)">
        Está mal
      </button>
    }
  `,
  host: { class: 'block', '(keydown)': '$event.stopPropagation()' },
})
export class ReportQuestion {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);

  readonly questionId = input.required<string>();
  readonly kind = input<'questions' | 'cards'>('questions');
  readonly reported = model.required<boolean>();
  protected readonly platform = platform;
  /** Starts again with each question. */
  protected readonly writing = linkedSignal({
    source: this.questionId,
    computation: () => false,
  });
  protected readonly busy = signal(false);

  protected report(note: string): Promise<void> {
    return this.send(true, (url) => this.http.put(url, { note }));
  }

  protected withdraw(): Promise<void> {
    return this.send(false, (url) => this.http.delete(url));
  }

  private async send(
    reported: boolean,
    request: (url: string) => ReturnType<HttpClient['get']>,
  ): Promise<void> {
    const id = this.questionId();
    this.busy.set(true);
    try {
      await firstValueFrom(request(`/api/${this.kind()}/${id}/report`));
      if (this.questionId() === id) {
        this.writing.set(false);
        this.reported.set(reported);
      }
    } catch (error) {
      this.toast.error(toApiError(error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
