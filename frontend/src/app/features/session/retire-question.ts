import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, linkedSignal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { toApiError } from '../../core/errors';
import { ToastService } from '../../core/toast.service';

/** Lets an administrator take a bad question out of the bank while studying. */
@Component({
  selector: 'app-retire-question',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (auth.isAdmin()) {
      @if (state() === 'done') {
        <p role="status" class="mt-3 text-sm text-muted">
          Ya no saldrá en más tests. Para recuperarla, edítala en «Banco de preguntas» y márcala
          como activa.
        </p>
      } @else {
        <button
          type="button"
          class="btn btn-quiet btn-small mt-2 -ml-3"
          [disabled]="state() === 'busy'"
          (click)="retire()"
        >
          Está mal: quitar del banco
        </button>
      }
    }
  `,
  host: { class: 'block' },
})
export class RetireQuestion {
  protected readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);

  readonly questionId = input.required<string>();
  /** Starts again with each question. */
  protected readonly state = linkedSignal<string, 'ready' | 'busy' | 'done'>({
    source: this.questionId,
    computation: () => 'ready',
  });

  protected async retire(): Promise<void> {
    const id = this.questionId();
    this.state.set('busy');
    try {
      await firstValueFrom(this.http.post(`/api/admin/questions/${id}/deactivate`, {}));
      if (this.questionId() === id) this.state.set('done');
    } catch (error) {
      this.toast.error(toApiError(error).message);
      if (this.questionId() === id) this.state.set('ready');
    }
  }
}
