import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { DIFFICULTY_LABELS, optionLetter, plural, TYPE_LABELS } from '../../core/labels';
import type { AdminQuestion, Page } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Pager } from '../../shared/pager';
import { Empty, LoadError, Loading } from '../../shared/states';
import { OppositionStore } from './opposition.store';

const SEARCH_DELAY_MS = 300;

@Component({
  selector: 'app-questions-page',
  imports: [Empty, Icon, LoadError, Loading, Pager, RouterLink],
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
      <p class="mt-3 text-sm text-muted" aria-live="polite">{{ count(data.total) }}</p>
      <ul class="mt-1 divide-y divide-line">
        @for (question of data.items; track question.id) {
          <li>
            <a
              [routerLink]="question.id"
              class="-mx-2 block rounded-xl px-2 py-3.5 transition-colors hover:bg-raised"
            >
              <span class="flex flex-wrap gap-1.5">
                <span class="tag">{{ question.externalId }}</span>
                <span class="tag">Tema {{ question.topic.number }}</span>
                <span class="tag">{{ types[question.type] }}</span>
                <span class="tag">{{ difficulties[question.difficulty] }}</span>
                @if (!question.isActive) {
                  <span class="tag tag-warn">Desactivada</span>
                }
              </span>
              <span class="mt-1.5 line-clamp-2 font-medium break-words">{{
                question.statement
              }}</span>
              <span class="mt-0.5 line-clamp-1 text-sm text-muted">
                {{ letter(question.correctOptionIndex) }}.
                {{ question.options[question.correctOptionIndex] }}
              </span>
            </a>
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
    } @else if (questions.error()) {
      <app-load-error class="mt-4 block" [error]="questions.error()" (retry)="questions.reload()" />
    } @else {
      <app-loading class="mt-4 block" />
    }
  `,
})
export class QuestionsPage {
  protected readonly store = inject(OppositionStore);

  /** Query parameter: topic selected when the page opens. */
  readonly tema = input<string>();
  /** Query parameter: study material the questions come from. */
  readonly documento = input<string>();

  protected readonly types = TYPE_LABELS;
  protected readonly difficulties = DIFFICULTY_LABELS;
  protected readonly letter = optionLetter;
  protected readonly topicId = linkedSignal(() => this.tema() ?? '');
  protected readonly type = signal('');
  protected readonly difficulty = signal('');
  private readonly search = signal('');
  protected readonly page = signal(1);
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly questions = httpResource<Page<AdminQuestion>>(() => {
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
      url: '/api/admin/questions',
      params: {
        oppositionId,
        page: this.page(),
        ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
      },
    };
  });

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
