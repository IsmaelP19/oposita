import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../core/auth.service';
import { plural } from '../../core/labels';
import type { MyQuestion, MyQuestionsFilter, Page, Study } from '../../core/models';
import { StudyService } from '../../core/study.service';
import { Icon } from '../../shared/icon';
import { NoOpposition } from '../../shared/no-opposition';
import { Pager } from '../../shared/pager';
import { Empty, LoadError, Loading } from '../../shared/states';

const TEST_SIZE = 20;

@Component({
  selector: 'app-review-page',
  imports: [DatePipe, Empty, Icon, LoadError, Loading, NoOpposition, Pager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1 class="page-title">Repaso</h1>
      <p class="mt-1.5 text-muted">
        Una pregunta fallada se consolida cuando la aciertas {{ streak() }} veces seguidas.
      </p>

      @if (!auth.oppositionId()) {
        <app-no-opposition class="mt-5 block" />
      } @else {
        <div class="tabs mt-5" role="group" aria-label="Preguntas">
          @for (tab of tabs; track tab.filter) {
            <button
              type="button"
              class="tab"
              [class.tab-active]="filter() === tab.filter"
              [attr.aria-pressed]="filter() === tab.filter"
              (click)="show(tab.filter)"
            >
              {{ tab.label }}
            </button>
          }
        </div>

        @if (questions.hasValue()) {
          @let page = questions.value();
          @if (page.total > 0 && filter() !== 'CONSOLIDATED') {
            <button
              type="button"
              class="btn btn-primary mt-4 w-full"
              [disabled]="study.starting()"
              (click)="start()"
            >
              {{ study.starting() ? 'Preparando…' : startLabel(page.total) }}
            </button>
          }
          @if (page.total === 0) {
            @switch (filter()) {
              @case ('FAILED') {
                <app-empty icon="check" title="No tienes errores pendientes">
                  Las preguntas que falles en cualquier test aparecerán aquí.
                </app-empty>
              }
              @case ('CONSOLIDATED') {
                <app-empty icon="review" title="Aún no has consolidado ninguna pregunta">
                  Acierta una pregunta {{ streak() }} veces seguidas para consolidarla.
                </app-empty>
              }
              @default {
                <app-empty icon="bookmark" title="No has guardado ninguna pregunta">
                  Usa el marcador durante un test para volver a ella más tarde.
                </app-empty>
              }
            }
          }
          <ul class="mt-3 divide-y divide-line">
            @for (question of page.items; track question.id) {
              <li class="flex items-start gap-2 py-4">
                <div class="min-w-0 flex-1">
                  <p class="text-sm text-muted">
                    {{ question.topicNumber }}. {{ question.topicTitle }}
                  </p>
                  <p class="mt-1 font-medium break-words">{{ question.statement }}</p>
                  <p class="mt-2 flex flex-wrap gap-1.5">
                    <span class="tag tag-good">{{ hits(question) }}</span>
                    <span class="tag tag-bad">{{ misses(question) }}</span>
                    @if (question.blankCount > 0) {
                      <span class="tag">{{ question.blankCount }} en blanco</span>
                    }
                    @if (question.status === 'FAILED') {
                      <span class="tag tag-brand">
                        Racha {{ question.correctStreak }}/{{ streak() }}
                      </span>
                    }
                    @if (question.lastAnsweredAt; as date) {
                      <span class="tag">{{ date | date: 'd MMM' }}</span>
                    }
                  </p>
                </div>
                <button
                  type="button"
                  class="btn-icon"
                  [class.!text-brand-ink]="question.bookmarked"
                  [attr.aria-pressed]="question.bookmarked"
                  aria-label="Favorita"
                  (click)="toggleBookmark(question)"
                >
                  <app-icon name="bookmark" [filled]="question.bookmarked" />
                </button>
              </li>
            }
          </ul>
          <app-pager [data]="page" [(page)]="pageNumber" />
        } @else if (questions.error()) {
          <app-load-error
            class="mt-4 block"
            [error]="questions.error()"
            (retry)="questions.reload()"
          />
        } @else {
          <app-loading class="mt-4 block" />
        }
      }
    </div>
  `,
})
export class ReviewPage {
  protected readonly auth = inject(AuthService);
  protected readonly study = inject(StudyService);

  protected readonly tabs: { filter: MyQuestionsFilter; label: string }[] = [
    { filter: 'FAILED', label: 'Errores' },
    { filter: 'BOOKMARKED', label: 'Favoritas' },
    { filter: 'CONSOLIDATED', label: 'Consolidadas' },
  ];
  protected readonly filter = signal<MyQuestionsFilter>('FAILED');
  protected readonly pageNumber = signal(1);

  private readonly studyData = httpResource<Study>(() => {
    const id = this.auth.oppositionId();
    return id && `/api/oppositions/${id}/study`;
  });
  protected readonly streak = computed(() =>
    this.studyData.hasValue() ? this.studyData.value().consolidationStreak : 3,
  );
  protected readonly questions = httpResource<Page<MyQuestion>>(() => {
    const id = this.auth.oppositionId();
    if (!id) return undefined;
    return {
      url: `/api/oppositions/${id}/my-questions`,
      params: { filter: this.filter(), page: this.pageNumber() },
    };
  });

  protected show(filter: MyQuestionsFilter): void {
    this.filter.set(filter);
    this.pageNumber.set(1);
  }

  protected startLabel(total: number): string {
    const size = Math.min(total, TEST_SIZE);
    return `Hacer un test con ${plural(size, 'pregunta', 'preguntas')}`;
  }

  protected hits(question: MyQuestion): string {
    return plural(question.correctCount, 'acierto', 'aciertos');
  }

  protected misses(question: MyQuestion): string {
    return plural(question.wrongCount, 'error', 'errores');
  }

  protected start(): void {
    void this.study.start({
      mode: this.filter() === 'BOOKMARKED' ? 'BOOKMARKS' : 'REVIEW',
      questionCount: TEST_SIZE,
    });
  }

  protected async toggleBookmark(question: MyQuestion): Promise<void> {
    const bookmarked = await this.study.toggleBookmark(question.id, question.bookmarked);
    this.questions.update(
      (page) =>
        page && {
          ...page,
          items: page.items.map((item) =>
            item.id === question.id ? { ...item, bookmarked } : item,
          ),
        },
    );
  }
}
