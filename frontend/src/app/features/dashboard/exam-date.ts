import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom, type Observable } from 'rxjs';
import { toApiError } from '../../core/errors';
import { plural } from '../../core/labels';
import type { DailyPlan } from '../../core/models';

/** Days left for the exam, and the form to change the date. */
@Component({
  selector: 'app-exam-date',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="flex flex-wrap items-center gap-x-2 text-sm">
      <span>{{ label() }}</span>
      <button
        type="button"
        class="inline-flex min-h-11 items-center font-semibold text-brand-ink underline"
        (click)="open()"
      >
        {{ exam() ? 'Cambiar fecha' : 'Poner fecha' }}
      </button>
    </p>

    <dialog #dialog class="modal modal-sheet" aria-labelledby="exam-date-title">
      <!-- With the focus on the date, iOS would open its calendar at once. -->
      <h2 id="exam-date-title" class="text-xl outline-none" tabindex="-1" autofocus>
        Fecha del examen
      </h2>
      <p class="mt-1.5 text-sm text-muted">
        Con ella se reparten los temas que te faltan y ningún repaso queda para después.
      </p>
      <form #f="ngForm" class="mt-4 space-y-4" (ngSubmit)="f.valid && save()">
        <div>
          <label class="label" for="exam-on">Día</label>
          <input
            id="exam-on"
            name="examOn"
            type="date"
            class="field"
            required
            [(ngModel)]="examOn"
          />
        </div>
        <label class="flex min-h-11 items-center gap-3">
          <input type="checkbox" name="isEstimated" class="check" [(ngModel)]="isEstimated" />
          Es una fecha estimada, todavía no es oficial
        </label>
        @if (error()) {
          <p role="alert" class="notice bg-bad-soft text-bad-ink">{{ error() }}</p>
        }
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          @if (exam()) {
            <button type="button" class="btn btn-danger sm:mr-auto" (click)="remove()">
              Quitar fecha
            </button>
          }
          <button type="button" class="btn btn-secondary" (click)="dialog.close()">Cancelar</button>
          <button type="submit" class="btn btn-primary" [disabled]="f.invalid">Guardar</button>
        </div>
      </form>
    </dialog>
  `,
  host: { class: 'block' },
})
export class ExamDate {
  readonly oppositionId = input.required<string>();
  readonly exam = input.required<DailyPlan['exam']>();
  readonly changed = output<void>();

  private readonly http = inject(HttpClient);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly examOn = signal('');
  protected readonly isEstimated = signal(true);
  protected readonly error = signal('');

  protected readonly label = computed(() => {
    const exam = this.exam();
    if (!exam) return 'Sin fecha de examen.';
    if (exam.daysLeft < 0) return 'La fecha del examen ya ha pasado.';
    if (exam.daysLeft === 0) return 'El examen es hoy.';
    const days = plural(exam.daysLeft, 'día', 'días');
    const verb = exam.daysLeft === 1 ? 'Falta' : 'Faltan';
    return `${verb} ${days} para el examen${exam.isEstimated ? ' (fecha estimada)' : ''}.`;
  });

  protected open(): void {
    const exam = this.exam();
    this.examOn.set(exam?.examOn ?? '');
    this.isEstimated.set(exam?.isEstimated ?? true);
    this.error.set('');
    this.dialog().nativeElement.showModal();
  }

  protected save(): Promise<void> {
    const body = { examOn: this.examOn(), isEstimated: this.isEstimated() };
    return this.send(this.http.put<void>(this.url(), body));
  }

  protected remove(): Promise<void> {
    return this.send(this.http.delete<void>(this.url()));
  }

  private url(): string {
    return `/api/oppositions/${this.oppositionId()}/exam-date`;
  }

  private async send(request: Observable<void>): Promise<void> {
    try {
      await firstValueFrom(request);
      this.dialog().nativeElement.close();
      this.changed.emit();
    } catch (error) {
      this.error.set(toApiError(error).message);
    }
  }
}
