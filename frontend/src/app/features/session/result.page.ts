import { DecimalPipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { formatDuration, percent, plural } from '../../core/labels';
import type { Confidence, Session, SessionQuestion } from '../../core/models';
import { StudyService } from '../../core/study.service';
import { Icon } from '../../shared/icon';
import { LoadError, Loading } from '../../shared/states';
import { Explanation } from './explanation';
import { MistakeReasonPicker } from './mistake-reason';
import { QuestionOptions } from './question-options';

type Outcome = 'correct' | 'wrong' | 'blank';

const ANSWERED: Record<Confidence, string> = {
  SURE: 'Con seguridad',
  UNSURE: 'Con dudas',
  GUESS: 'Al azar',
};

/** A mistake that the user would make again without noticing. */
const isOverconfident = (question: SessionQuestion) =>
  question.confidence === 'SURE' && question.correction?.isCorrect === false;

const RING_LENGTH = 2 * Math.PI * 52;

@Component({
  selector: 'app-result-page',
  imports: [
    DecimalPipe,
    Explanation,
    Icon,
    LoadError,
    Loading,
    MistakeReasonPicker,
    QuestionOptions,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      @if (session(); as test) {
        <h1 class="page-title">{{ test.title }}</h1>

        <section class="card mt-4 flex flex-col items-center gap-5 sm:flex-row sm:gap-7 sm:p-6">
          <div class="relative size-36 shrink-0">
            <svg viewBox="0 0 120 120" class="size-full -rotate-90" fill="none" aria-hidden="true">
              <circle cx="60" cy="60" r="52" stroke-width="11" class="stroke-raised" />
              @if (share() > 0) {
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  stroke-width="11"
                  stroke-linecap="round"
                  [class]="ringColor()"
                  [attr.stroke-dasharray]="share() * ringLength + ' ' + ringLength"
                />
              }
            </svg>
            <p class="absolute inset-0 flex flex-col items-center justify-center">
              @if (test.score !== null) {
                <span class="font-display text-4xl font-bold">
                  {{ test.score | number: '1.2-2' }}
                </span>
                <span class="text-sm text-muted">sobre {{ test.maxScore | number }}</span>
              } @else {
                <span class="font-display text-4xl font-bold">
                  {{ accuracy() === null ? '—' : accuracy() + ' %' }}
                </span>
                <span class="text-sm text-muted">aciertos</span>
              }
            </p>
          </div>
          <div class="w-full min-w-0 flex-1 text-center sm:text-left">
            @if (test.passed !== null) {
              <p class="tag !text-sm" [class]="test.passed ? 'tag-good' : 'tag-bad'">
                <app-icon [name]="test.passed ? 'check' : 'close'" class="!size-4" />
                {{ test.passed ? 'Aprobado' : 'Suspenso' }}
              </p>
            }
            <p class="mt-1.5 text-lg font-semibold text-balance">{{ message() }}</p>
            <dl class="mt-4 grid grid-cols-4 gap-2 text-center sm:text-left">
              <div>
                <dt class="text-xs text-muted">Aciertos</dt>
                <dd class="tabular text-xl font-bold text-good-ink">{{ test.correctCount }}</dd>
              </div>
              <div>
                <dt class="text-xs text-muted">Errores</dt>
                <dd class="tabular text-xl font-bold text-bad-ink">{{ test.wrongCount }}</dd>
              </div>
              <div>
                <dt class="text-xs text-muted">En blanco</dt>
                <dd class="tabular text-xl font-bold">{{ test.blankCount }}</dd>
              </div>
              <div>
                <dt class="text-xs text-muted">Tiempo</dt>
                <dd class="tabular text-xl font-bold whitespace-nowrap">{{ duration() }}</dd>
              </div>
            </dl>
          </div>
        </section>

        @if (sections().length > 1) {
          <ul class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            @for (section of sections(); track section.name) {
              <li class="card flex items-baseline justify-between gap-3 !py-3">
                <span class="font-semibold">{{ section.name }}</span>
                <span class="tabular text-sm text-muted">
                  {{ section.correct }} de {{ section.total }} correctas
                </span>
              </li>
            }
          </ul>
        }

        @if (familiarity(); as result) {
          <section class="card mt-3 !py-3" aria-labelledby="new-title">
            <h2 id="new-title" class="sr-only">Preguntas nuevas y repetidas</h2>
            <dl class="grid grid-cols-2 gap-3">
              <div>
                <dt class="font-semibold">Nuevas para ti</dt>
                <dd class="tabular text-sm text-muted">{{ result.fresh }}</dd>
              </div>
              <div>
                <dt class="font-semibold">Ya vistas</dt>
                <dd class="tabular text-sm text-muted">{{ result.seen }}</dd>
              </div>
            </dl>
            <p class="mt-2 text-sm text-muted">
              Fíjate en las nuevas: son las que más se parecen a lo que te pasará en el examen.
            </p>
          </section>
        }

        @if (certainty(); as result) {
          <section class="card mt-3 !py-3" aria-labelledby="certainty-title">
            <h2 id="certainty-title" class="font-sans text-base font-semibold tracking-normal">
              Según cómo respondiste
            </h2>
            <dl class="mt-2 divide-y divide-line">
              @for (row of result.rows; track row.label) {
                <div class="flex flex-wrap items-baseline justify-between gap-x-3 py-2">
                  <dt>{{ row.label }}</dt>
                  <dd class="tabular text-sm text-muted">
                    {{ row.right }}
                    @if (row.points) {
                      · <span class="font-semibold text-ink">{{ row.points }}</span>
                    }
                  </dd>
                </div>
              }
            </dl>
            @if (result.hasPoints) {
              <p class="mt-1 text-sm text-muted">
                Los puntos son lo que ganaste o perdiste por responder en vez de dejarlas en blanco.
              </p>
            }
          </section>
        }

        @if (overconfident(); as count) {
          <p class="mt-3 rounded-xl bg-warn-soft p-4 text-warn-ink">
            Has fallado {{ count }} que creías saber. Empieza por ahí: en «Errores» salen las
            primeras.
          </p>
        }

        <div class="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          @if (hasMistakes()) {
            <button
              type="button"
              class="btn btn-primary"
              [disabled]="study.starting()"
              (click)="study.review()"
            >
              Repasar mis errores
            </button>
          }
          <a
            class="btn"
            [class]="hasMistakes() ? 'btn-secondary' : 'btn-primary'"
            [routerLink]="test.mode === 'EXAM' ? '/simulacro' : '/practicar'"
            [queryParams]="test.mode === 'CASE' ? { ver: 'supuestos' } : null"
          >
            @switch (test.mode) {
              @case ('EXAM') {
                Otro simulacro
              }
              @case ('CASE') {
                Otro supuesto
              }
              @default {
                Otro test
              }
            }
          </a>
        </div>

        <h2 class="mt-9 text-xl">Preguntas</h2>
        <div class="tabs mt-3" role="group" aria-label="Filtrar preguntas">
          @for (option of filters(); track option.value) {
            <button
              type="button"
              class="tab"
              [class.tab-active]="filter() === option.value"
              [attr.aria-pressed]="filter() === option.value"
              (click)="filter.set(option.value)"
            >
              {{ option.label }}
              <span class="tabular ml-1.5 text-muted">{{ option.count }}</span>
            </button>
          }
        </div>

        <ul class="mt-2 divide-y divide-line">
          @for (question of visible(); track question.id) {
            @let outcome = outcomeOf(question);
            <li class="flex items-start">
              <details class="group min-w-0 flex-1 py-1">
                <summary class="flex list-none items-start gap-3 rounded-xl py-3">
                  <span
                    class="bubble !size-8"
                    [class]="
                      outcome === 'correct'
                        ? 'bubble-good'
                        : outcome === 'wrong'
                          ? 'bubble-bad'
                          : ''
                    "
                  >
                    @switch (outcome) {
                      @case ('correct') {
                        <app-icon name="check" class="!size-4" />
                        <span class="sr-only">Acertada</span>
                      }
                      @case ('wrong') {
                        <app-icon name="close" class="!size-4" />
                        <span class="sr-only">Fallada</span>
                      }
                      @default {
                        <span class="sr-only">En blanco</span>
                      }
                    }
                  </span>
                  <span class="min-w-0 flex-1">
                    <span class="block text-sm text-muted">
                      {{ question.position + 1 }} · Tema {{ question.topicNumber }}.
                      {{ question.topicTitle }}
                    </span>
                    @if (noteOf(question); as note) {
                      <span class="tag my-1">{{ note }}</span>
                    }
                    <span class="block font-medium break-words group-open:whitespace-pre-line">
                      {{ question.statement }}
                    </span>
                  </span>
                  <app-icon
                    name="next"
                    class="mt-1.5 text-muted transition-transform group-open:rotate-90"
                  />
                </summary>
                <div class="pb-5 md:pl-11">
                  <app-question-options [question]="question" />
                  @if (outcome === 'wrong') {
                    <app-mistake-reason
                      class="mt-4"
                      [sessionId]="test.id"
                      [questionId]="question.id"
                      [reason]="question.mistakeReason"
                      (reasonChange)="patch(question.id, { mistakeReason: $event })"
                    />
                  }
                  @if (question.correction; as correction) {
                    <app-explanation
                      class="mt-4 rounded-xl bg-raised p-4"
                      [correction]="correction"
                      [questionId]="question.questionId"
                      [reported]="question.reported"
                      (reportedChange)="patch(question.id, { reported: $event })"
                    />
                  }
                </div>
              </details>
              @if (question.questionId) {
                <button
                  type="button"
                  class="btn-icon mt-2.5"
                  [class.!text-brand-ink]="question.bookmarked"
                  [attr.aria-pressed]="question.bookmarked"
                  aria-label="Favorita"
                  (click)="toggleBookmark(question)"
                >
                  <app-icon name="bookmark" [filled]="question.bookmarked" />
                </button>
              }
            </li>
          } @empty {
            <li class="py-8 text-center text-muted">No hay preguntas en este grupo.</li>
          }
        </ul>
      } @else if (resource.error()) {
        <app-load-error [error]="resource.error()" (retry)="resource.reload()" />
      } @else {
        <app-loading />
      }
    </div>
  `,
})
export class ResultPage {
  private readonly router = inject(Router);
  protected readonly study = inject(StudyService);

  /** Route parameter. */
  readonly id = input.required<string>();

  protected readonly ringLength = RING_LENGTH;
  protected readonly resource = httpResource<Session>(() => `/api/sessions/${this.id()}`);
  protected readonly session = computed(() => {
    const session = this.resource.hasValue() ? this.resource.value() : null;
    return session && session.status !== 'IN_PROGRESS' ? session : null;
  });
  protected readonly filter = signal<Outcome | 'all'>('all');

  protected readonly accuracy = computed(() => {
    const session = this.session();
    return session && percent(session.correctCount, session.correctCount + session.wrongCount);
  });
  /** Filled part of the ring, from 0 to 1. */
  protected readonly share = computed(() => {
    const session = this.session();
    if (!session) return 0;
    return session.score !== null && session.maxScore
      ? session.score / session.maxScore
      : (this.accuracy() ?? 0) / 100;
  });
  protected readonly ringColor = computed(() => {
    const passed = this.session()?.passed;
    if (passed === null || passed === undefined) return 'stroke-brand';
    return passed ? 'stroke-good' : 'stroke-bad';
  });
  protected readonly duration = computed(() => {
    const session = this.session();
    if (!session?.finishedAt) return '—';
    return formatDuration(Date.parse(session.finishedAt) - Date.parse(session.startedAt));
  });
  private readonly leftBlank = computed(
    () => this.session()?.questions.some((question) => question.leftBlank) ?? false,
  );
  /** Blanks are reviewed like the mistakes. */
  protected readonly hasMistakes = computed(
    () => (this.session()?.wrongCount ?? 0) > 0 || this.leftBlank(),
  );
  protected readonly message = computed(() => {
    const session = this.session();
    if (session?.status === 'ABANDONED') return 'Abandonaste este test.';
    if (session?.passed === true) return 'Con esta nota pasarías el corte.';
    if (session?.passed === false) {
      return session.wrongCount > 0
        ? 'Revisa los errores: ahí están los puntos que faltan.'
        : 'Has dejado demasiadas en blanco para llegar al aprobado.';
    }
    const accuracy = this.accuracy();
    if (accuracy === null) return 'No respondiste ninguna pregunta.';
    if (accuracy >= 85 && this.leftBlank()) {
      return 'Bien lo que has respondido. Repasa lo que dejaste en blanco.';
    }
    if (accuracy >= 85) return 'Dominas estas preguntas.';
    if (accuracy >= 60) return 'Buena base. Repasa lo que has fallado.';
    return 'Cada error que repases ahora es uno menos en el examen.';
  });
  protected readonly sections = computed(() => {
    const session = this.session();
    return (session?.rules?.sections ?? []).map((section, position) => {
      const questions = session!.questions.filter((q) => q.sectionPosition === position);
      return {
        name: section.name,
        total: questions.length,
        correct: questions.filter((q) => q.correction?.isCorrect).length,
      };
    });
  });
  /** Right answers in an exam, split by whether the question was already known. */
  protected readonly familiarity = computed(() => {
    const session = this.session();
    if (session?.mode !== 'EXAM' || session.status !== 'COMPLETED') return null;
    const describe = (seenBefore: boolean) => {
      const questions = session.questions.filter((q) => q.seenBefore === seenBefore);
      if (questions.length === 0) return 'Ninguna';
      const correct = questions.filter((q) => q.correction?.isCorrect).length;
      return `${correct} de ${questions.length} correctas (${percent(correct, questions.length)} %)`;
    };
    return { fresh: describe(false), seen: describe(true) };
  });
  /** Right answers by how sure the user was. Null if every one was the same. */
  protected readonly certainty = computed(() => {
    const session = this.session();
    const answered = (session?.questions ?? []).filter((q) => q.confidence !== null);
    if (!answered.some((q) => q.confidence !== 'SURE')) return null;
    const rows = (Object.keys(ANSWERED) as Confidence[]).flatMap((confidence) => {
      const questions = answered.filter((q) => q.confidence === confidence);
      if (questions.length === 0) return [];
      const right = questions.filter((q) => q.correction?.isCorrect).length;
      const points = confidence === 'SURE' ? null : (session?.risk?.[confidence] ?? null);
      return {
        label: ANSWERED[confidence],
        right: `${right} de ${questions.length} correctas`,
        points: points === null ? null : signedPoints(points),
      };
    });
    return { rows, hasPoints: rows.some(({ points }) => points !== null) };
  });
  protected readonly overconfident = computed(() => {
    const count = (this.session()?.questions ?? []).filter(isOverconfident).length;
    return count === 0 ? null : plural(count, 'pregunta', 'preguntas');
  });
  protected readonly filters = computed(() => {
    const questions = this.session()?.questions ?? [];
    const count = (outcome: Outcome) =>
      questions.filter((question) => this.outcomeOf(question) === outcome).length;
    return [
      { value: 'all', label: 'Todas', count: questions.length },
      { value: 'wrong', label: 'Errores', count: count('wrong') },
      { value: 'blank', label: 'En blanco', count: count('blank') },
      { value: 'correct', label: 'Aciertos', count: count('correct') },
    ] as const;
  });
  protected readonly visible = computed(() => {
    const filter = this.filter();
    const questions = (this.session()?.questions ?? []).filter(
      (question) => filter === 'all' || this.outcomeOf(question) === filter,
    );
    return filter === 'wrong'
      ? questions.sort((a, b) => Number(isOverconfident(b)) - Number(isOverconfident(a)))
      : questions;
  });

  constructor() {
    effect(() => {
      if (this.resource.hasValue() && this.resource.value().status === 'IN_PROGRESS') {
        void this.router.navigate(['/test', this.id()], { replaceUrl: true });
      }
    });
  }

  protected outcomeOf(question: SessionQuestion): Outcome {
    const isCorrect = question.correction?.isCorrect ?? null;
    if (isCorrect === null) return 'blank';
    return isCorrect ? 'correct' : 'wrong';
  }

  protected noteOf(question: SessionQuestion): string | null {
    if (isOverconfident(question)) return 'Creías saberla';
    if (question.confidence === 'UNSURE') return 'Con dudas';
    return question.confidence === 'GUESS' ? 'Al azar' : null;
  }

  protected async toggleBookmark(question: SessionQuestion): Promise<void> {
    if (!question.questionId) return;
    this.patch(question.id, {
      bookmarked: await this.study.toggleBookmark(question.questionId, question.bookmarked),
    });
  }

  protected patch(id: string, changes: Partial<SessionQuestion>): void {
    this.resource.update(
      (session) =>
        session && {
          ...session,
          questions: session.questions.map((q) => (q.id === id ? { ...q, ...changes } : q)),
        },
    );
  }
}

/** "+0,50 puntos" or "−0,33 puntos". */
function signedPoints(points: number): string {
  const sign = points > 0 ? '+' : points < 0 ? '−' : '';
  const amount = Math.abs(points).toLocaleString('es', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}${amount} puntos`;
}
