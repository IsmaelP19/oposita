import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { cardPlanLabel, plural } from '../../core/labels';
import type { DailyPlan, PlannedTopic, TopicProgress } from '../../core/models';
import { REVIEW_TEST_SIZE, StudyService } from '../../core/study.service';
import { Icon } from '../../shared/icon';

/** What to do today, in order. */
@Component({
  selector: 'app-today',
  imports: [Icon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let today = plan();
    <section class="card" aria-labelledby="today-title">
      <h2 id="today-title" class="text-xl">Hoy</h2>
      <ol class="mt-2 divide-y divide-line">
        <li class="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
          @if (today.reviews.due > 0) {
            <div class="min-w-0 flex-1">
              <p class="font-semibold">Repasa lo que toca</p>
              <p class="text-sm text-muted">{{ reviewLabel() }}</p>
            </div>
            <button
              type="button"
              class="btn btn-primary"
              [disabled]="study.starting()"
              (click)="study.review()"
            >
              Repasar
            </button>
          } @else {
            <p class="flex min-w-0 flex-1 items-center gap-2 text-muted">
              <app-icon name="check" class="text-good-ink" />
              {{
                today.reviews.doneToday > 0 ? 'Repaso de hoy, hecho' : 'No tienes repasos para hoy'
              }}
            </p>
          }
        </li>
        @if (cardsLeft() > 0) {
          <li class="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
            <div class="min-w-0 flex-1">
              <p class="font-semibold">Tarjetas</p>
              <p class="text-sm text-muted">{{ cardsLabel() }}</p>
            </div>
            <a class="btn btn-secondary" routerLink="/tarjetas/estudiar">Ver tarjetas</a>
          </li>
        } @else if (today.cards.doneToday > 0) {
          <li class="flex items-center gap-2 py-4 text-muted">
            <app-icon name="check" class="text-good-ink" /> Tarjetas de hoy, hechas
          </li>
        }
        @for (topic of studied(); track topic.id) {
          <li class="flex items-center gap-2 py-4 text-muted">
            <app-icon name="check" class="text-good-ink" />
            <span class="min-w-0">Tema {{ topic.number }}. {{ topic.title }}, hecho</span>
          </li>
        }
        @for (item of pending(); track item.topic.id) {
          <li class="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
            <div class="min-w-0 flex-1">
              <p class="font-semibold">Tema {{ item.topic.number }}. {{ item.topic.title }}</p>
              <p class="text-sm text-muted">{{ item.reason }}</p>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <a class="btn btn-secondary" [routerLink]="['/temas', item.topic.id]">Leer</a>
              <button
                type="button"
                class="btn btn-primary"
                [attr.aria-label]="'Hacer el test del tema ' + item.topic.number"
                [disabled]="study.starting()"
                (click)="study.topicTest(item.topic.id)"
              >
                Test
              </button>
            </div>
          </li>
        }
        @if (today.mockExam.due) {
          <li class="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
            <div class="min-w-0 flex-1">
              <p class="font-semibold">Simulacro de la semana</p>
              <p class="text-sm text-muted">Hace al menos una semana que no haces ninguno.</p>
            </div>
            <a class="btn btn-secondary" routerLink="/simulacro">Ver simulacro</a>
          </li>
        } @else if (today.mockExam.doneToday) {
          <li class="flex items-center gap-2 py-4 text-muted">
            <app-icon name="check" class="text-good-ink" /> Simulacro, hecho
          </li>
        }
      </ol>
      @if (finished()) {
        <p class="notice bg-good-soft text-good-ink">
          Has terminado lo de hoy. Si quieres seguir, elige otro tema en
          <a class="font-semibold underline" routerLink="/practicar">Practicar</a>.
        </p>
      }
    </section>
  `,
  host: { class: 'block' },
})
export class Today {
  protected readonly study = inject(StudyService);
  readonly plan = input.required<DailyPlan>();
  readonly topics = input.required<TopicProgress[]>();

  private readonly byId = computed(() => new Map(this.topics().map((topic) => [topic.id, topic])));
  protected readonly studied = computed(() =>
    this.plan().topics.studied.flatMap((id) => this.byId().get(id) ?? []),
  );
  protected readonly pending = computed(() =>
    this.plan().topics.pending.flatMap((item) => {
      const topic = this.byId().get(item.id);
      return topic ? [{ topic, reason: this.reason(item) }] : [];
    }),
  );
  protected readonly reviewLabel = computed(() => {
    const { due } = this.plan().reviews;
    const questions = plural(due, 'pregunta', 'preguntas');
    return due > REVIEW_TEST_SIZE ? `${questions}, en tandas de ${REVIEW_TEST_SIZE}` : questions;
  });
  protected readonly cardsLeft = computed(() => this.plan().cards.due + this.plan().cards.fresh);
  protected readonly cardsLabel = computed(() => cardPlanLabel(this.plan().cards));
  protected readonly finished = computed(() => {
    const { reviews, topics, mockExam } = this.plan();
    return (
      reviews.due === 0 &&
      this.cardsLeft() === 0 &&
      topics.pending.length === 0 &&
      topics.studied.length > 0 &&
      !mockExam.due
    );
  });

  private reason({ reason, correct, total }: PlannedTopic): string {
    if (reason === 'NEW') return 'Todavía no has respondido nada de este tema';
    const result = `${correct} de ${total} en tus últimas respuestas`;
    return reason === 'WEAK' ? `Para reforzar: ${result}` : `Para no olvidarlo: ${result}`;
  }
}
