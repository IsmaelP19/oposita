import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth.service';
import { plural } from '../../core/labels';
import type { MyQuestion, MyQuestionsFilter, Page, Study } from '../../core/models';
import { REVIEW_TEST_SIZE, StudyService } from '../../core/study.service';
import { Icon } from '../../shared/icon';
import { NoOpposition } from '../../shared/no-opposition';
import { Pager } from '../../shared/pager';
import { Empty, LoadError, Loading } from '../../shared/states';

@Component({
  selector: 'app-review-page',
  imports: [DatePipe, Empty, FormsModule, Icon, LoadError, Loading, NoOpposition, Pager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1 class="page-title">Repaso</h1>
      <p class="mt-1.5 text-muted">
        Cada pregunta vuelve 1, 3, 7, 16 y 35 días después de acertarla. Si la fallas o la dejas en
        blanco, empieza de nuevo. Si aciertas al azar, vuelve al día siguiente.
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
          @if (page.total > 0 && (filter() === 'DUE' || filter() === 'BOOKMARKED')) {
            <button
              type="button"
              class="btn btn-primary mt-4 w-full"
              [disabled]="study.starting()"
              (click)="start()"
            >
              {{ study.starting() ? 'Preparando…' : startLabel(page.total) }}
            </button>
            <label class="mt-2 flex min-h-11 items-center gap-3">
              <input type="checkbox" class="check" [(ngModel)]="fromMemory" />
              Responder de memoria, con las opciones tapadas
            </label>
          }
          @if (page.total === 0) {
            @switch (filter()) {
              @case ('DUE') {
                <app-empty icon="check" title="Hoy no te toca repasar nada">
                  Las preguntas que respondas volverán a salir aquí cuando llegue su día.
                </app-empty>
              }
              @case ('FAILED') {
                <app-empty icon="check" title="No tienes errores pendientes">
                  Las preguntas que falles o dejes en blanco en cualquier test aparecerán aquí.
                </app-empty>
              }
              @case ('CONSOLIDATED') {
                <app-empty icon="review" title="Aún no has consolidado ninguna pregunta">
                  Acierta una pregunta en {{ streak() }} repasos seguidos, cada uno en su día.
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
                        Repaso {{ question.level }}/{{ streak() }}
                      </span>
                    }
                    @if (question.dueOn && filter() !== 'DUE') {
                      <span class="tag">Vuelve el {{ question.dueOn | date: 'd MMM' }}</span>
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
    { filter: 'DUE', label: 'Hoy' },
    { filter: 'FAILED', label: 'Errores' },
    { filter: 'BOOKMARKED', label: 'Favoritas' },
    { filter: 'CONSOLIDATED', label: 'Consolidadas' },
  ];
  protected readonly filter = signal<MyQuestionsFilter>('DUE');
  protected readonly pageNumber = signal(1);
  protected readonly fromMemory = signal(false);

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
    const size = Math.min(total, REVIEW_TEST_SIZE);
    const questions = plural(size, 'pregunta', 'preguntas');
    if (this.filter() !== 'DUE') return `Hacer un test con ${questions}`;
    return total > size ? `Repasar ${size} de ${total} preguntas` : `Repasar ${questions}`;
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
      questionCount: REVIEW_TEST_SIZE,
      fromMemory: this.fromMemory(),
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
