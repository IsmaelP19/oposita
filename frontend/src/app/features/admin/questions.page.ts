import { NgTemplateOutlet } from '@angular/common';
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
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { toApiError } from '../../core/errors';
import { DIFFICULTY_LABELS, optionLetter, plural, TYPE_LABELS } from '../../core/labels';
import type { AdminQuestion, Page } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Icon } from '../../shared/icon';
import { Pager } from '../../shared/pager';
import { Empty, LoadError, Loading } from '../../shared/states';
import { OppositionStore } from './opposition.store';

const SEARCH_DELAY_MS = 300;

@Component({
  selector: 'app-questions-page',
  imports: [ConfirmDialog, Empty, Icon, LoadError, Loading, NgTemplateOutlet, Pager, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex items-center justify-between gap-3">
      <h2 class="text-xl">Preguntas</h2>
      <a routerLink="nueva" class="btn btn-secondary btn-small">
        <app-icon name="plus" /> Añadir pregunta
      </a>
    </div>
    <div class="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-[3fr_3fr_2fr_2fr]">
      <input
        type="search"
        class="field"
        placeholder="Buscar por texto, ID o etiqueta"
        aria-label="Buscar preguntas"
        (input)="searchFor($any($event.target).value)"
      />
      <select
        class="field"
        aria-label="Tema"
        [value]="topicId()"
        (change)="topicId.set($any($event.target).value); page.set(1)"
      >
        <option value="">Todos los temas</option>
        @for (topic of store.opposition()?.topics; track topic.id) {
          <option [value]="topic.id" [selected]="topic.id === topicId()">
            {{ topic.number }}. {{ topic.title }}
          </option>
        }
      </select>
      <select
        class="field"
        aria-label="Tipo"
        (change)="type.set($any($event.target).value); page.set(1)"
      >
        <option value="">Todos los tipos</option>
        <option value="THEORETICAL">Teóricas</option>
        <option value="PRACTICAL">Prácticas</option>
      </select>
      <select
        class="field"
        aria-label="Dificultad"
        (change)="difficulty.set($any($event.target).value); page.set(1)"
      >
        <option value="">Toda dificultad</option>
        <option value="EASY">Fácil</option>
        <option value="MEDIUM">Media</option>
        <option value="HARD">Difícil</option>
      </select>
    </div>

    @if (documento()) {
      <p class="notice mt-3 flex flex-wrap items-center gap-x-4 bg-raised">
        Solo se muestran las generadas a partir de un archivo.
        <a class="inline-flex min-h-11 items-center font-semibold text-brand-ink" routerLink="."
          >Ver todas</a
        >
      </p>
    }

    @if (questions.hasValue()) {
      @let data = questions.value();
      <div class="mt-3 flex min-h-11 flex-wrap items-center justify-between gap-x-3">
        <p class="text-sm text-muted" aria-live="polite">
          {{ count(data.total) }}
          @if (selected(); as chosen) {
            · {{ chosen.size }} {{ chosen.size === 1 ? 'seleccionada' : 'seleccionadas' }}
          }
        </p>
        @if (selected()) {
          <div class="flex flex-wrap gap-1">
            <button
              type="button"
              class="btn btn-quiet btn-small"
              [disabled]="busy() || data.total === 0"
              (click)="selectAll()"
            >
              Seleccionar todas
            </button>
            <button
              type="button"
              class="btn btn-quiet btn-small"
              [disabled]="busy()"
              (click)="selected.set(null)"
            >
              Cancelar
            </button>
          </div>
        } @else if (data.total > 0) {
          <button type="button" class="btn btn-quiet btn-small" (click)="selected.set(none)">
            Seleccionar
          </button>
        }
      </div>
      <ul class="mt-1 divide-y divide-line">
        @for (question of data.items; track question.id) {
          <li>
            @if (selected(); as chosen) {
              <label
                class="-mx-2 flex cursor-pointer items-start gap-3 rounded-xl px-2 py-3.5 transition-colors hover:bg-raised has-checked:bg-brand-soft"
              >
                <input
                  type="checkbox"
                  class="check mt-0.5"
                  [checked]="chosen.has(question.id)"
                  (change)="toggle(question.id)"
                />
                <span class="min-w-0 flex-1">
                  <ng-container
                    [ngTemplateOutlet]="row"
                    [ngTemplateOutletContext]="{ $implicit: question }"
                  />
                </span>
              </label>
            } @else {
              <a
                [routerLink]="question.id"
                class="-mx-2 block rounded-xl px-2 py-3.5 transition-colors hover:bg-raised"
              >
                <ng-container
                  [ngTemplateOutlet]="row"
                  [ngTemplateOutletContext]="{ $implicit: question }"
                />
              </a>
            }
          </li>
        } @empty {
          <li>
            <app-empty icon="search" title="No hay preguntas que mostrar">
              Cambia los filtros, añade una pregunta o importa un archivo.
            </app-empty>
          </li>
        }
      </ul>
      <app-pager [data]="data" [(page)]="page" />
      @if (selected(); as chosen) {
        <div
          class="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] mt-3 border-t border-line bg-bg py-3 md:bottom-0"
        >
          <button
            type="button"
            class="btn btn-danger w-full"
            [disabled]="busy() || chosen.size === 0"
            (click)="remove()"
          >
            <app-icon name="trash" />
            {{ busy() ? 'Un momento…' : 'Eliminar ' + count(chosen.size) }}
          </button>
        </div>
      }
    } @else if (questions.error()) {
      <app-load-error class="mt-4 block" [error]="questions.error()" (retry)="questions.reload()" />
    } @else {
      <app-loading class="mt-4 block" />
    }

    <ng-template #row let-item>
      @let question = typed(item);
      <span class="flex flex-wrap gap-1.5">
        <span class="tag">{{ question.externalId }}</span>
        <span class="tag">Tema {{ question.topic.number }}</span>
        <span class="tag">{{ types[question.type] }}</span>
        <span class="tag">{{ difficulties[question.difficulty] }}</span>
        @if (!question.isActive) {
          <span class="tag tag-warn">Desactivada</span>
        }
      </span>
      <span class="mt-1.5 line-clamp-2 font-medium break-words">{{ question.statement }}</span>
      <span class="mt-0.5 line-clamp-1 text-sm text-muted">
        {{ letter(question.correctOptionIndex) }}.
        {{ question.options[question.correctOptionIndex] }}
      </span>
    </ng-template>

    <app-confirm-dialog
      #confirm
      [heading]="'¿Eliminar ' + count(selected()?.size ?? 0) + '?'"
      confirmLabel="Eliminar"
      [danger]="true"
    >
      Se borran del banco, junto con tu progreso y tus favoritas en ellas. Los tests que ya has
      hecho conservan su copia. No se puede deshacer.
    </app-confirm-dialog>
  `,
})
export class QuestionsPage {
  protected readonly store = inject(OppositionStore);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly confirm = viewChild.required<ConfirmDialog>('confirm');

  /** Query parameter: topic selected when the page opens. */
  readonly tema = input<string>();
  /** Query parameter: study material the questions come from. */
  readonly documento = input<string>();

  protected readonly types = TYPE_LABELS;
  protected readonly difficulties = DIFFICULTY_LABELS;
  protected readonly letter = optionLetter;
  /** Templates lose the type of what they receive. */
  protected readonly typed = (question: AdminQuestion) => question;
  protected readonly topicId = linkedSignal(() => this.tema() ?? '');
  protected readonly type = signal('');
  protected readonly difficulty = signal('');
  private readonly search = signal('');
  protected readonly page = signal(1);
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly filters = computed(() => {
    const oppositionId = this.store.id();
    if (!oppositionId) return undefined;
    const filters = {
      topicId: this.topicId(),
      documentId: this.documento(),
      type: this.type(),
      difficulty: this.difficulty(),
      search: this.search(),
    };
    return {
      oppositionId,
      ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
    } as Record<string, string>;
  });
  protected readonly questions = httpResource<Page<AdminQuestion>>(() => {
    const filters = this.filters();
    return filters && { url: '/api/admin/questions', params: { ...filters, page: this.page() } };
  });

  protected readonly none: ReadonlySet<string> = new Set();
  /** Null when not selecting. Other filters start again, so that nothing hidden is deleted. */
  protected readonly selected = linkedSignal<unknown, ReadonlySet<string> | null>({
    source: this.filters,
    computation: (_, previous) => (previous?.value ? this.none : null),
  });
  protected readonly busy = signal(false);

  protected toggle(id: string): void {
    const chosen = new Set(this.selected());
    if (!chosen.delete(id)) chosen.add(id);
    this.selected.set(chosen);
  }

  /** Every page of the current filters. */
  protected async selectAll(): Promise<void> {
    const params = this.filters();
    if (!params) return;
    this.busy.set(true);
    try {
      const ids = await firstValueFrom(
        this.http.get<string[]>('/api/admin/questions/ids', { params }),
      );
      // The filters may have changed meanwhile.
      if (params === this.filters() && this.selected()) this.selected.set(new Set(ids));
    } catch (error) {
      this.toast.error(toApiError(error).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const ids = [...(this.selected() ?? [])];
    if (ids.length === 0 || !(await this.confirm().ask())) return;
    this.busy.set(true);
    try {
      const { deleted } = await firstValueFrom(
        this.http.post<{ deleted: number }>('/api/admin/questions/delete', {
          oppositionId: this.store.id(),
          ids,
        }),
      );
      this.toast.info(deleted === 1 ? 'Pregunta eliminada.' : `${deleted} preguntas eliminadas.`);
      this.selected.set(null);
      this.page.set(1);
      this.questions.reload();
      this.store.resource.reload();
    } catch (error) {
      this.toast.error(toApiError(error).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected searchFor(text: string): void {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.search.set(text.trim());
      this.page.set(1);
    }, SEARCH_DELAY_MS);
  }

  protected count(total: number): string {
    return plural(total, 'pregunta', 'preguntas');
  }
}
