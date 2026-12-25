import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { toApiError } from '../../core/errors';
import { penaltyLabel, plural } from '../../core/labels';
import type { ExamData, ExamSectionData } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Icon } from '../../shared/icon';
import { Empty } from '../../shared/states';
import { OppositionStore } from './opposition.store';

type SavedExam = ExamData & { id: string };

const NEW_SECTION: ExamSectionData = {
  name: 'Parte teórica',
  questionType: 'THEORETICAL',
  questionCount: 40,
  pointsPerQuestion: 1,
};

const NEW_EXAM: ExamData = {
  name: '',
  isDefault: false,
  durationMinutes: null,
  maxScore: 10,
  passScore: 5,
  penaltyNumerator: 1,
  penaltyDenominator: 3,
  sections: [NEW_SECTION],
};

@Component({
  selector: 'app-exams-page',
  imports: [ConfirmDialog, Empty, FormsModule, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (form(); as data) {
      <h2 class="text-xl">{{ editingId() ? 'Editar simulacro' : 'Nuevo simulacro' }}</h2>
      <form #f="ngForm" class="card mt-3 space-y-5" (ngSubmit)="f.valid && save()">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label class="label" for="name">Nombre</label>
            <input
              id="name"
              name="name"
              class="field"
              required
              minlength="2"
              maxlength="120"
              [ngModel]="data.name"
              (ngModelChange)="set({ name: $event })"
            />
          </div>
          <div>
            <label class="label" for="duration">Duración en minutos</label>
            <input
              id="duration"
              name="duration"
              type="number"
              class="field"
              min="1"
              max="600"
              placeholder="Sin límite"
              [ngModel]="data.durationMinutes"
              (ngModelChange)="set({ durationMinutes: $event })"
            />
          </div>
          <div>
            <label class="label" for="max">Nota máxima</label>
            <input
              id="max"
              name="max"
              type="number"
              class="field"
              required
              min="1"
              max="1000"
              step="0.01"
              [ngModel]="data.maxScore"
              (ngModelChange)="set({ maxScore: $event })"
            />
          </div>
          <div>
            <label class="label" for="pass">Nota de aprobado</label>
            <input
              id="pass"
              name="pass"
              type="number"
              class="field"
              required
              min="0"
              [max]="data.maxScore"
              step="0.01"
              [ngModel]="data.passScore"
              (ngModelChange)="set({ passScore: $event })"
            />
          </div>
          <div>
            <label class="label" for="penalty">Penalización por error</label>
            <select
              id="penalty"
              name="penalty"
              class="field"
              [ngModel]="data.penaltyNumerator + '/' + data.penaltyDenominator"
              (ngModelChange)="setPenalty($event)"
            >
              @for (option of penalties(data); track option) {
                <option [value]="option">{{ describePenalty(option) }}</option>
              }
            </select>
          </div>
        </div>

        <fieldset>
          <legend class="label">Partes del examen</legend>
          <div class="space-y-3">
            @for (section of data.sections; track $index) {
              <div
                class="grid grid-cols-2 items-end gap-3 rounded-xl bg-raised p-3 sm:grid-cols-[2fr_1.5fr_1fr_1fr_auto]"
              >
                <div class="col-span-2 sm:col-span-1">
                  <label class="label" [for]="'section-name-' + $index">Nombre</label>
                  <input
                    [id]="'section-name-' + $index"
                    [name]="'sectionName' + $index"
                    class="field"
                    required
                    maxlength="100"
                    [ngModel]="section.name"
                    (ngModelChange)="setSection($index, { name: $event })"
                  />
                </div>
                <div class="col-span-2 sm:col-span-1">
                  <label class="label" [for]="'section-type-' + $index">Tipo de pregunta</label>
                  <select
                    [id]="'section-type-' + $index"
                    [name]="'sectionType' + $index"
                    class="field"
                    [ngModel]="section.questionType"
                    (ngModelChange)="setSection($index, { questionType: $event })"
                  >
                    <option value="THEORETICAL">Teóricas</option>
                    <option value="PRACTICAL">Prácticas</option>
                  </select>
                </div>
                <div>
                  <label class="label" [for]="'section-count-' + $index">Preguntas</label>
                  <input
                    [id]="'section-count-' + $index"
                    [name]="'sectionCount' + $index"
                    type="number"
                    class="field"
                    required
                    min="1"
                    max="300"
                    [ngModel]="section.questionCount"
                    (ngModelChange)="setSection($index, { questionCount: $event })"
                  />
                </div>
                <div>
                  <label class="label" [for]="'section-points-' + $index">Peso</label>
                  <input
                    [id]="'section-points-' + $index"
                    [name]="'sectionPoints' + $index"
                    type="number"
                    class="field"
                    required
                    min="0.0001"
                    max="1000"
                    step="0.0001"
                    [ngModel]="section.pointsPerQuestion"
                    (ngModelChange)="setSection($index, { pointsPerQuestion: $event })"
                  />
                </div>
                <button
                  type="button"
                  class="btn-icon"
                  aria-label="Quitar esta parte"
                  [disabled]="data.sections.length === 1"
                  (click)="removeSection($index)"
                >
                  <app-icon name="trash" />
                </button>
              </div>
            }
          </div>
          <p class="hint">
            El peso es el valor de cada pregunta respecto a las demás. Con el mismo peso en todas
            las partes, todas las preguntas valen igual.
          </p>
          @if (data.sections.length < 10) {
            <button type="button" class="btn btn-quiet btn-small mt-2" (click)="addSection()">
              <app-icon name="plus" /> Añadir parte
            </button>
          }
        </fieldset>

        <label class="flex min-h-8 items-center gap-3">
          <input
            type="checkbox"
            name="default"
            class="check"
            [disabled]="wasDefault()"
            [ngModel]="data.isDefault"
            (ngModelChange)="set({ isDefault: $event })"
          />
          Simulacro predeterminado
        </label>
        @if (error()) {
          <p role="alert" class="notice bg-bad-soft text-bad-ink">{{ error() }}</p>
        }
        <div class="flex flex-wrap gap-2">
          <button type="submit" class="btn btn-primary" [disabled]="f.invalid">Guardar</button>
          <button type="button" class="btn btn-secondary" (click)="form.set(null)">Cancelar</button>
        </div>
        @if (editingId()) {
          <p class="hint">Los simulacros ya hechos conservan las reglas con las que se crearon.</p>
        }
      </form>
    } @else {
      <div class="flex items-center justify-between gap-3">
        <h2 class="text-xl">Simulacros</h2>
        <button type="button" class="btn btn-secondary btn-small" (click)="edit()">
          <app-icon name="plus" /> Añadir simulacro
        </button>
      </div>
      <ul class="mt-3 grid grid-cols-1 gap-3">
        @for (exam of store.opposition()?.exams; track exam.id) {
          <li class="card flex items-start gap-1">
            <div class="min-w-0 flex-1">
              <p class="font-semibold">
                {{ exam.name }}
                @if (exam.isDefault) {
                  <span class="tag tag-brand ml-1">Predeterminado</span>
                }
              </p>
              <p class="mt-1 text-sm text-muted">{{ describe(exam) }}</p>
            </div>
            <button
              type="button"
              class="btn-icon"
              [attr.aria-label]="'Editar ' + exam.name"
              (click)="edit(exam)"
            >
              <app-icon name="edit" />
            </button>
            @if (!exam.isDefault) {
              <button
                type="button"
                class="btn-icon"
                [attr.aria-label]="'Eliminar ' + exam.name"
                (click)="remove(exam)"
              >
                <app-icon name="trash" />
              </button>
            }
          </li>
        } @empty {
          <li>
            <app-empty icon="exam" title="No hay simulacros configurados">
              Define cuántas preguntas tiene el examen y cómo se puntúa.
            </app-empty>
          </li>
        }
      </ul>
    }

    <app-confirm-dialog
      #confirm
      heading="¿Eliminar el simulacro?"
      confirmLabel="Eliminar"
      [danger]="true"
    >
      Los resultados de los que ya has hecho se conservan.
    </app-confirm-dialog>
  `,
})
export class ExamsPage {
  protected readonly store = inject(OppositionStore);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly confirm = viewChild.required<ConfirmDialog>('confirm');

  protected readonly form = signal<ExamData | null>(null);
  protected readonly editingId = signal<string | null>(null);
  protected readonly wasDefault = signal(false);
  protected readonly error = signal('');

  protected describe(exam: ExamData): string {
    return [
      exam.sections.map((s) => `${s.name}: ${s.questionCount}`).join(', '),
      exam.durationMinutes
        ? plural(exam.durationMinutes, 'minuto', 'minutos')
        : 'Sin límite de tiempo',
      `Aprobado con ${exam.passScore} de ${exam.maxScore}`,
      penaltyLabel(exam.penaltyNumerator, exam.penaltyDenominator),
    ].join(' · ');
  }

  /** Usual penalties, plus the current one if it is not among them. */
  protected penalties(exam: ExamData): string[] {
    const usual = ['1/4', '1/3', '1/2', '1/1'];
    const none = `0/${exam.penaltyNumerator === 0 ? exam.penaltyDenominator : 1}`;
    const current = `${exam.penaltyNumerator}/${exam.penaltyDenominator}`;
    return [...new Set([none, ...usual, current])];
  }

  protected describePenalty(option: string): string {
    const [numerator, denominator] = option.split('/').map(Number);
    return penaltyLabel(numerator, denominator);
  }

  protected edit(exam?: SavedExam): void {
    this.error.set('');
    this.editingId.set(exam?.id ?? null);
    this.wasDefault.set(exam?.isDefault ?? false);
    const { id: _id, ...data } = exam ?? { ...NEW_EXAM, id: '' };
    this.form.set(data);
  }

  protected set(changes: Partial<ExamData>): void {
    this.form.update((form) => form && { ...form, ...changes });
  }

  protected setPenalty(option: string): void {
    const [penaltyNumerator, penaltyDenominator] = option.split('/').map(Number);
    this.set({ penaltyNumerator, penaltyDenominator });
  }

  protected setSection(index: number, changes: Partial<ExamSectionData>): void {
    this.form.update(
      (form) =>
        form && {
          ...form,
          sections: form.sections.map((section, i) =>
            i === index ? { ...section, ...changes } : section,
          ),
        },
    );
  }

  protected addSection(): void {
    const sections = this.form()?.sections ?? [];
    this.set({
      sections: [
        ...sections,
        { ...NEW_SECTION, name: 'Parte práctica', questionType: 'PRACTICAL', questionCount: 10 },
      ],
    });
  }

  protected removeSection(index: number): void {
    this.set({ sections: this.form()?.sections.filter((_, i) => i !== index) });
  }

  protected async save(): Promise<void> {
    this.error.set('');
    const id = this.editingId();
    try {
      await firstValueFrom(
        id
          ? this.http.put(`/api/admin/exams/${id}`, this.form())
          : this.http.post(`/api/admin/oppositions/${this.store.id()}/exams`, this.form()),
      );
      this.form.set(null);
      this.store.resource.reload();
      this.toast.info('Simulacro guardado.');
    } catch (error) {
      this.error.set(toApiError(error).message);
    }
  }

  protected async remove(exam: SavedExam): Promise<void> {
    if (!(await this.confirm().ask())) return;
    try {
      await firstValueFrom(this.http.delete(`/api/admin/exams/${exam.id}`));
      this.store.resource.reload();
    } catch (error) {
      this.toast.error(toApiError(error).message);
    }
  }
}
