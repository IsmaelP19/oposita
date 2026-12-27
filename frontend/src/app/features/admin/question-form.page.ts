import { HttpClient, httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { toApiError } from '../../core/errors';
import { optionLetter } from '../../core/labels';
import type { AdminQuestion, QuestionData } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { LoadError, Loading } from '../../shared/states';
import { OppositionStore } from './opposition.store';

type FormData = Omit<QuestionData, 'tags'> & { tags: string };

@Component({
  selector: 'app-question-form-page',
  imports: [ConfirmDialog, FormsModule, LoadError, Loading],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (form(); as data) {
      <h2 class="text-xl">{{ questionId() ? 'Editar pregunta' : 'Nueva pregunta' }}</h2>
      @if (reports().length > 0) {
        <div class="notice mt-3 bg-warn-soft text-warn-ink">
          <p class="font-semibold">Hay un aviso de que algo está mal en esta pregunta.</p>
          @for (report of reports(); track $index) {
            @if (report.note) {
              <p class="mt-1 break-words">«{{ report.note }}»</p>
            }
          }
          <p class="mt-1">Al guardar o eliminar la pregunta se da por revisado.</p>
          <button
            type="button"
            class="btn btn-secondary btn-small mt-3"
            [disabled]="busy()"
            (click)="dismiss()"
          >
            Está bien: quitar el aviso
          </button>
        </div>
      }
      <form #f="ngForm" class="card mt-3 space-y-5" (ngSubmit)="f.valid && save()">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-[2fr_1fr_1fr]">
          <div>
            <label class="label" for="topic">Tema</label>
            <select
              id="topic"
              name="topic"
              class="field"
              required
              [ngModel]="data.topicId"
              (ngModelChange)="set({ topicId: $event })"
            >
              <option value="" disabled>Elige un tema</option>
              @for (topic of store.opposition()?.topics; track topic.id) {
                <option [value]="topic.id">{{ topic.number }}. {{ topic.title }}</option>
              }
            </select>
          </div>
          <div>
            <label class="label" for="type">Tipo</label>
            <select
              id="type"
              name="type"
              class="field"
              [ngModel]="data.type"
              (ngModelChange)="set({ type: $event })"
            >
              <option value="THEORETICAL">Teórica</option>
              <option value="PRACTICAL">Práctica</option>
            </select>
          </div>
          <div>
            <label class="label" for="difficulty">Dificultad</label>
            <select
              id="difficulty"
              name="difficulty"
              class="field"
              [ngModel]="data.difficulty"
              (ngModelChange)="set({ difficulty: $event })"
            >
              <option value="EASY">Fácil</option>
              <option value="MEDIUM">Media</option>
              <option value="HARD">Difícil</option>
            </select>
          </div>
        </div>
        <div>
          <label class="label" for="statement">Enunciado</label>
          <textarea
            id="statement"
            name="statement"
            class="field"
            rows="3"
            required
            maxlength="4000"
            [ngModel]="data.statement"
            (ngModelChange)="set({ statement: $event })"
          ></textarea>
        </div>
        <fieldset>
          <legend class="label">Opciones. Marca la correcta.</legend>
          <div class="space-y-2">
            @for (option of data.options; track $index) {
              <div class="flex items-center gap-3">
                <input
                  type="radio"
                  name="correct"
                  class="check"
                  [value]="$index"
                  [attr.aria-label]="'La correcta es la ' + letter($index)"
                  [ngModel]="data.correctOptionIndex"
                  (ngModelChange)="set({ correctOptionIndex: $index })"
                />
                <input
                  [name]="'option' + $index"
                  class="field"
                  required
                  maxlength="1000"
                  [placeholder]="'Opción ' + letter($index)"
                  [attr.aria-label]="'Opción ' + letter($index)"
                  [ngModel]="option"
                  (ngModelChange)="setOption($index, $event)"
                />
              </div>
            }
          </div>
        </fieldset>
        <div>
          <label class="label" for="explanation">Explicación</label>
          <textarea
            id="explanation"
            name="explanation"
            class="field"
            rows="7"
            maxlength="6000"
            aria-describedby="explanation-hint"
            [ngModel]="data.explanation"
            (ngModelChange)="set({ explanation: $event })"
          ></textarea>
          <p id="explanation-hint" class="hint">
            Di también por qué no valen las otras opciones. Nómbralas por su texto, porque su orden
            cambia en cada test.
          </p>
        </div>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label class="label" for="source">Fuente</label>
            <input
              id="source"
              name="source"
              class="field"
              maxlength="1000"
              placeholder="Real Decreto 311/2022"
              [ngModel]="data.source"
              (ngModelChange)="set({ source: $event })"
            />
          </div>
          <div>
            <label class="label" for="reference">Referencia</label>
            <input
              id="reference"
              name="reference"
              class="field"
              maxlength="1000"
              placeholder="Artículo 40"
              [ngModel]="data.reference"
              (ngModelChange)="set({ reference: $event })"
            />
          </div>
          <div>
            <label class="label" for="tags">Etiquetas</label>
            <input
              id="tags"
              name="tags"
              class="field"
              placeholder="RAID, almacenamiento"
              [ngModel]="data.tags"
              (ngModelChange)="set({ tags: $event })"
            />
            <p class="hint">Separadas por comas.</p>
          </div>
          <div>
            <label class="label" for="external">Identificador</label>
            <input
              id="external"
              name="external"
              class="field"
              maxlength="64"
              pattern="[A-Za-z0-9][A-Za-z0-9._\\-]{2,63}"
              autocapitalize="none"
              placeholder="MAI-2026-T17-0001"
              [ngModel]="data.externalId"
              (ngModelChange)="set({ externalId: $event })"
            />
            <p class="hint">
              Las importaciones lo usan para actualizar la pregunta. Si lo dejas vacío, se genera
              uno.
            </p>
          </div>
        </div>
        <div class="space-y-2">
          <label class="flex min-h-8 items-center gap-3">
            <input
              type="checkbox"
              name="shuffle"
              class="check"
              [ngModel]="data.shuffleOptions"
              (ngModelChange)="set({ shuffleOptions: $event })"
            />
            Mezclar las opciones en los tests
          </label>
          <label class="flex min-h-8 items-center gap-3">
            <input
              type="checkbox"
              name="active"
              class="check"
              [ngModel]="data.isActive"
              (ngModelChange)="set({ isActive: $event })"
            />
            Incluir en los tests nuevos
          </label>
        </div>
        @if (error()) {
          <p role="alert" class="notice bg-bad-soft text-bad-ink">{{ error() }}</p>
        }
        <div class="flex flex-wrap gap-2">
          <button type="submit" class="btn btn-primary" [disabled]="busy() || f.invalid">
            {{ busy() ? 'Guardando…' : 'Guardar pregunta' }}
          </button>
          <button type="button" class="btn btn-secondary" (click)="back()">Cancelar</button>
          @if (questionId()) {
            <button type="button" class="btn btn-danger sm:ml-auto" (click)="remove()">
              Eliminar
            </button>
          }
        </div>
      </form>
    } @else if (question.error()) {
      <app-load-error [error]="question.error()" (retry)="question.reload()" />
    } @else {
      <app-loading />
    }

    <app-confirm-dialog
      #confirm
      heading="¿Eliminar la pregunta?"
      confirmLabel="Eliminar"
      [danger]="true"
    >
      Perderás tu progreso en ella. Los tests que ya has hecho conservan su copia. Si solo quieres
      que deje de aparecer, desmarca «Incluir en los tests nuevos».
    </app-confirm-dialog>
  `,
})
export class QuestionFormPage {
  protected readonly store = inject(OppositionStore);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly confirm = viewChild.required<ConfirmDialog>('confirm');

  /** Route parameter. Missing when creating a question. */
  readonly questionId = input<string>();

  protected readonly letter = optionLetter;
  protected readonly question = httpResource<AdminQuestion>(() => {
    const id = this.questionId();
    return id && `/api/admin/questions/${id}`;
  });
  private readonly optionCount = computed(() => this.store.opposition()?.optionsPerQuestion ?? 3);
  protected readonly form = linkedSignal<FormData | null>(() => {
    if (!this.questionId()) {
      return {
        topicId: '',
        externalId: null,
        type: 'THEORETICAL',
        difficulty: 'MEDIUM',
        statement: '',
        options: Array<string>(this.optionCount()).fill(''),
        correctOptionIndex: 0,
        explanation: null,
        source: null,
        reference: null,
        tags: '',
        shuffleOptions: true,
        isActive: true,
      };
    }
    if (!this.question.hasValue()) return null;
    const question = this.question.value();
    return {
      topicId: question.topicId,
      externalId: question.externalId,
      type: question.type,
      difficulty: question.difficulty,
      statement: question.statement,
      options: question.options,
      correctOptionIndex: question.correctOptionIndex,
      explanation: question.explanation,
      source: question.source,
      reference: question.reference,
      tags: question.tags.join(', '),
      shuffleOptions: question.shuffleOptions,
      isActive: question.isActive,
    };
  });
  protected readonly reports = computed(() =>
    this.question.hasValue() ? this.question.value().reports : [],
  );
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected set(changes: Partial<FormData>): void {
    this.form.update((form) => form && { ...form, ...changes });
  }

  protected setOption(index: number, text: string): void {
    this.form.update(
      (form) =>
        form && { ...form, options: form.options.map((old, i) => (i === index ? text : old)) },
    );
  }

  protected async save(): Promise<void> {
    const form = this.form();
    if (!form) return;
    const data: QuestionData = {
      ...form,
      tags: form.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    };
    this.busy.set(true);
    this.error.set('');
    try {
      const id = this.questionId();
      await firstValueFrom(
        id
          ? this.http.put(`/api/admin/questions/${id}`, data)
          : this.http.post('/api/admin/questions', data),
      );
      this.store.resource.reload();
      this.toast.info('Pregunta guardada.');
      this.back();
    } catch (error) {
      this.error.set(toApiError(error).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected async dismiss(): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(
        this.http.post(`/api/admin/questions/${this.questionId()}/resolve-reports`, {}),
      );
      this.store.resource.reload();
      this.toast.info('Aviso quitado.');
      this.back();
    } catch (error) {
      this.toast.error(toApiError(error).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(): Promise<void> {
    if (!(await this.confirm().ask())) return;
    try {
      await firstValueFrom(this.http.delete(`/api/admin/questions/${this.questionId()}`));
      this.store.resource.reload();
      this.toast.info('Pregunta eliminada.');
      this.back();
    } catch (error) {
      this.toast.error(toApiError(error).message);
    }
  }

  protected back(): void {
    void this.router.navigate(['/admin/oposiciones', this.store.id(), 'preguntas']);
  }
}
