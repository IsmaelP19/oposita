import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../app/core/auth.service';
import { DIFFICULTY_LABELS, optionLetter, plural, TYPE_LABELS } from '../app/core/labels';
import type { AdminQuestion, Correction, Page, Study } from '../app/core/models';
import { Explanation } from '../app/features/session/explanation';
import { Icon } from '../app/shared/icon';
import { Pager } from '../app/shared/pager';
import { NO_FILTERS, QuestionFilters } from '../app/shared/question-filters';
import { Empty, LoadError, Loading } from '../app/shared/states';

/** The bank to read on the iPhone. It is edited on the Mac. */
@Component({
  selector: 'app-bank-page',
  imports: [Empty, Explanation, Icon, LoadError, Loading, Pager, QuestionFilters, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <a
        routerLink="/ajustes"
        class="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-muted"
      >
        <app-icon name="back" class="!size-4" /> Ajustes
      </a>
      <h1 class="page-title">Banco de preguntas</h1>
      <p class="mt-1.5 text-muted">
        Solo para consultar: las preguntas se añaden y se corrigen en el Mac.
      </p>
      <a
        routerLink="/tarjetas/todas"
        class="card mt-4 flex items-center gap-3 !py-3.5 transition-colors hover:bg-raised"
      >
        <app-icon name="cards" class="text-brand-ink" />
        <span class="min-w-0 flex-1 font-semibold">Todas las tarjetas</span>
        <app-icon name="next" class="text-muted" />
      </a>
      <app-question-filters
        class="mt-4"
        placeholder="Buscar en las preguntas"
        [topics]="topics()"
        [(filters)]="choices"
      />
      <label class="mt-2 flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          class="check"
          [checked]="reported()"
          (change)="reported.set($any($event.target).checked)"
        />
        Solo las que tienen un aviso mío
      </label>

      @if (questions.hasValue()) {
        @let data = questions.value();
        <p class="mt-2 text-sm text-muted" aria-live="polite">{{ count(data.total) }}</p>
        <ul class="mt-1 divide-y divide-line">
          @for (question of data.items; track question.id) {
            <li class="py-4">
              <p class="flex flex-wrap gap-1.5">
                <span class="tag">Tema {{ question.topic.number }}</span>
                <span class="tag">{{ types[question.type] }}</span>
                <span class="tag">{{ difficulties[question.difficulty] }}</span>
                @if (!question.isActive) {
                  <span class="tag tag-warn">Desactivada</span>
                }
                @if (question.reports.length > 0) {
                  <span class="tag tag-warn">Con aviso</span>
                }
              </p>
              <p class="mt-2 font-medium break-words whitespace-pre-line">
                {{ question.statement }}
              </p>
              @let isOpen = open().has(question.id);
              <ul class="mt-2 space-y-1.5">
                @for (option of question.options; track $index) {
                  @let isRight = isOpen && $index === question.correctOptionIndex;
                  <li
                    class="flex gap-2 rounded-lg px-2 py-1.5 break-words"
                    [class]="isRight ? 'bg-good-soft font-semibold text-good-ink' : ''"
                  >
                    <span>{{ letter($index) }}.</span>
                    <span class="min-w-0">
                      @if (isRight) {
                        <span class="sr-only">Respuesta correcta:</span>
                      }
                      {{ option }}
                    </span>
                  </li>
                }
              </ul>
              <button
                type="button"
                class="btn btn-secondary btn-small mt-3"
                [attr.aria-expanded]="isOpen"
                (click)="toggle(question.id)"
              >
                {{ isOpen ? 'Ocultar respuesta' : 'Ver respuesta' }}
              </button>
              @if (isOpen) {
                @for (report of question.reports; track $index) {
                  @if (report.note) {
                    <p class="notice mt-3 bg-warn-soft break-words text-warn-ink">
                      Tu aviso: «{{ report.note }}»
                    </p>
                  }
                }
                <app-explanation
                  class="mt-3 rounded-xl bg-raised p-4"
                  [correction]="correction(question)"
                  [questionId]="question.id"
                  [reported]="question.reports.length > 0"
                  (reportedChange)="questions.reload()"
                />
              }
            </li>
          } @empty {
            <li>
              <app-empty icon="search" title="No hay preguntas que mostrar">
                Prueba con otras palabras o cambia los filtros.
              </app-empty>
            </li>
          }
        </ul>
        <app-pager [data]="data" [(page)]="page" />
      } @else if (questions.error()) {
        <app-load-error
          class="mt-4 block"
          [error]="questions.error()"
          (retry)="questions.reload()"
        />
      } @else {
        <app-loading class="mt-4 block" />
      }
    </div>
  `,
})
export class BankPage {
  private readonly auth = inject(AuthService);

  protected readonly types = TYPE_LABELS;
  protected readonly difficulties = DIFFICULTY_LABELS;
  protected readonly letter = optionLetter;
  protected readonly choices = signal(NO_FILTERS);
  protected readonly reported = signal(false);
  /** The answers stay hidden: seeing them first would spoil the tests. */
  protected readonly open = signal<ReadonlySet<string>>(new Set());

  private readonly study = httpResource<Study>(() => {
    const id = this.auth.oppositionId();
    return id && `/api/oppositions/${id}/study`;
  });
  protected readonly topics = computed(() =>
    this.study.hasValue() ? this.study.value().topics : [],
  );
  private readonly filters = computed(() => {
    const filters = {
      oppositionId: this.auth.oppositionId(),
      ...this.choices(),
      reported: this.reported() && 'true',
    };
    return Object.fromEntries(Object.entries(filters).filter(([, value]) => value)) as Record<
      string,
      string
    >;
  });
  protected readonly page = linkedSignal({ source: this.filters, computation: () => 1 });
  protected readonly questions = httpResource<Page<AdminQuestion>>(() => {
    if (!this.auth.oppositionId()) return undefined;
    return {
      url: '/api/admin/questions',
      params: { ...this.filters(), page: this.page() },
    };
  });

  protected toggle(id: string): void {
    const open = new Set(this.open());
    if (!open.delete(id)) open.add(id);
    this.open.set(open);
  }

  protected correction(question: AdminQuestion): Correction {
    return {
      isCorrect: false,
      correctIndex: question.correctOptionIndex,
      explanation: question.explanation,
      source: question.source,
      reference: question.reference,
      isGenerated: question.isGenerated,
      documentId: null,
      sourcePage: question.sourcePage,
    };
  }

  protected count(total: number): string {
    return plural(total, 'pregunta', 'preguntas');
  }
}
