import { DecimalPipe, formatDate, formatNumber } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { MISTAKE_LABELS, percent, plural } from '../../core/labels';
import type {
  MistakeReason,
  Page,
  SessionMode,
  SessionSummary,
  Statistics,
  TopicProgress,
} from '../../core/models';
import { BankProgress } from '../../shared/bank-progress';
import { Icon } from '../../shared/icon';
import { NoOpposition } from '../../shared/no-opposition';
import { Pager } from '../../shared/pager';
import { SessionList } from '../../shared/session-list';
import { Empty, LoadError, Loading } from '../../shared/states';
import { type ChartPoint, LineChart } from './line-chart';

const MISTAKE_ADVICE: Record<MistakeReason, { text: string; path?: string; link?: string }> = {
  UNKNOWN: {
    text: 'Lee el resumen del tema antes de hacer más tests.',
    path: '/temas',
    link: 'Ir a los temas',
  },
  MISREAD: {
    text: 'Lee todas las opciones antes de elegir, y fíjate en si piden la correcta o la incorrecta.',
  },
  CONFUSED: {
    text: 'Compara los dos conceptos en la explicación y repásalos con tarjetas.',
    path: '/tarjetas',
    link: 'Ir a las tarjetas',
  },
};

@Component({
  selector: 'app-stats-page',
  imports: [
    BankProgress,
    DecimalPipe,
    Empty,
    Icon,
    LineChart,
    LoadError,
    Loading,
    NoOpposition,
    Pager,
    RouterLink,
    SessionList,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-wide">
      <h1 class="page-title">Progreso</h1>
      @if (!auth.oppositionId()) {
        <app-no-opposition class="mt-5 block" />
      } @else if (stats.hasValue()) {
        @let data = stats.value();
        <section class="card mt-5" aria-labelledby="answers-title">
          <h2 id="answers-title" class="sr-only">Respuestas</h2>
          <dl class="grid grid-cols-2 gap-y-4 sm:grid-cols-4">
            <div>
              <dt class="text-sm text-muted">Aciertos</dt>
              <dd class="mt-0.5 font-display text-2xl font-bold">
                {{ data.totals.correctAnswers | number }}
              </dd>
            </div>
            <div>
              <dt class="text-sm text-muted">Errores</dt>
              <dd class="mt-0.5 font-display text-2xl font-bold">
                {{ data.totals.wrongAnswers | number }}
              </dd>
            </div>
            <div>
              <dt class="text-sm text-muted">En blanco</dt>
              <dd class="mt-0.5 font-display text-2xl font-bold">
                {{ data.totals.blankAnswers | number }}
              </dd>
            </div>
            <div>
              <dt class="text-sm text-muted">Porcentaje de aciertos</dt>
              <dd class="mt-0.5 font-display text-2xl font-bold">
                {{ accuracy() === null ? '—' : accuracy() + ' %' }}
              </dd>
            </div>
          </dl>
          @if (data.totals.questionCount > 0) {
            <h3 class="mt-5 mb-3 border-t border-line pt-5 font-sans text-sm tracking-normal">
              Estado de las {{ data.totals.questionCount | number }} preguntas del banco
            </h3>
            <app-bank-progress [totals]="data.totals" />
          }
        </section>

        <div class="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
          <section class="card min-w-0" aria-labelledby="trend-title">
            <h2 id="trend-title" class="text-lg">Porcentaje de aciertos por día</h2>
            @if (daily().length > 0) {
              <app-line-chart
                class="mt-3"
                label="Porcentaje de aciertos por día"
                [points]="daily()"
                [max]="100"
              />
            } @else {
              <app-empty icon="stats" title="Sin datos todavía">
                Responde algunas preguntas para ver cómo evolucionas.
              </app-empty>
            }
          </section>
          <section class="card min-w-0" aria-labelledby="exams-title">
            <h2 id="exams-title" class="text-lg">Notas de los simulacros</h2>
            @if (exams().length > 0) {
              <app-line-chart
                class="mt-3"
                label="Notas de los simulacros"
                [points]="exams()"
                [max]="maxScore()"
                [threshold]="passLine()"
              />
            } @else {
              <app-empty icon="exam" title="Aún no has hecho simulacros">
                Haz uno para saber en qué nota estás.
              </app-empty>
            }
          </section>
        </div>

        <section class="mt-8" aria-labelledby="weak-title">
          <h2 id="weak-title" class="text-xl">Temas que necesitan más estudio</h2>
          @if (weakTopics().length > 0) {
            <ul class="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              @for (weak of weakTopics(); track weak.topic.id) {
                <li>
                  <a
                    routerLink="/practicar"
                    [queryParams]="{ tema: weak.topic.id }"
                    class="card flex h-full items-center gap-3 !py-3 transition-colors hover:bg-raised"
                  >
                    <span class="min-w-0 flex-1">
                      <span class="block font-medium">
                        {{ weak.topic.number }}. {{ weak.topic.title }}
                      </span>
                      <span class="block text-sm text-muted">{{ weak.detail }}</span>
                    </span>
                    <span class="tag tag-bad tabular">{{ weak.accuracy }} %</span>
                  </a>
                </li>
              }
            </ul>
          } @else {
            <p class="mt-1.5 text-muted">
              {{
                accuracy() === null
                  ? 'Aparecerán aquí cuando tengas al menos tres respuestas en un tema.'
                  : 'Ningún tema con tres respuestas o más baja del 70 % de aciertos.'
              }}
            </p>
          }
          @if (untouchedTopics().length > 0) {
            <details class="group mt-3">
              <summary class="flex min-h-11 list-none items-center gap-2 font-medium">
                <app-icon
                  name="next"
                  class="text-muted transition-transform group-open:rotate-90"
                />
                {{ untouchedLabel() }}
              </summary>
              <ul class="grid grid-cols-1 gap-x-8 pl-7 sm:grid-cols-2">
                @for (topic of untouchedTopics(); track topic.id) {
                  <li>
                    <a
                      routerLink="/practicar"
                      [queryParams]="{ tema: topic.id }"
                      class="flex min-h-11 items-center text-sm hover:underline"
                    >
                      {{ topic.number }}. {{ topic.title }}
                    </a>
                  </li>
                }
              </ul>
            </details>
          }
        </section>

        <section class="mt-8" aria-labelledby="mistakes-title">
          <h2 id="mistakes-title" class="text-xl">Por qué fallas</h2>
          @if (mistakes().length > 0) {
            <p class="mt-1.5 text-sm text-muted">
              Cuenta solo los fallos en los que has indicado el motivo.
            </p>
            <ul class="mt-3 grid grid-cols-1 gap-2.5 lg:grid-cols-3">
              @for (item of mistakes(); track item.label) {
                <li class="card !py-3">
                  <p class="flex items-baseline justify-between gap-3">
                    <span class="font-semibold">{{ item.label }}</span>
                    <span class="tabular text-sm text-muted">{{ item.share }}</span>
                  </p>
                  <div class="mt-2 h-2 rounded-r bg-raised" aria-hidden="true">
                    <div class="h-full rounded-r bg-brand" [style.width.%]="item.percent"></div>
                  </div>
                  <p class="mt-2 text-sm text-muted">{{ item.advice.text }}</p>
                  @if (item.advice.path) {
                    <a
                      [routerLink]="item.advice.path"
                      class="inline-flex min-h-11 items-center text-sm font-semibold text-brand-ink underline"
                    >
                      {{ item.advice.link }}
                    </a>
                  }
                </li>
              }
            </ul>
          } @else {
            <p class="mt-1.5 text-muted">
              Cuando falles una pregunta, indica el motivo debajo de la respuesta. Aquí verás qué te
              conviene cambiar.
            </p>
          }
        </section>

        <section class="mt-8" aria-labelledby="topics-title">
          <h2 id="topics-title" class="text-xl">Aciertos por tema</h2>
          <ol class="mt-3 grid grid-cols-1 gap-x-8 gap-y-3 lg:grid-cols-2">
            @for (topic of data.topics; track topic.id) {
              @let value = topicAccuracy(topic);
              <li class="text-sm">
                <div class="flex items-baseline gap-2">
                  <span class="min-w-0 flex-1 truncate" [title]="topic.title">
                    {{ topic.number }}. {{ topic.title }}
                  </span>
                  @if (value === null) {
                    <span class="text-muted">Sin respuestas</span>
                  } @else {
                    <span class="text-muted">
                      {{ topic.correctAnswers }} de {{ topic.correctAnswers + topic.wrongAnswers }}
                    </span>
                    <span class="tabular w-12 text-right font-semibold">{{ value }} %</span>
                  }
                </div>
                <div class="mt-1.5 h-2 rounded-r bg-raised" aria-hidden="true">
                  <div class="h-full rounded-r bg-brand" [style.width.%]="value ?? 0"></div>
                </div>
              </li>
            }
          </ol>
        </section>

        <section class="mt-8" aria-labelledby="history-title">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 id="history-title" class="text-xl">Historial</h2>
            <select
              class="field !w-auto"
              aria-label="Tipo de test"
              (change)="showMode($any($event.target).value)"
            >
              <option value="">Todos los tests</option>
              <option value="TOPICS">Por temas</option>
              <option value="RANDOM">Aleatorios</option>
              <option value="CASE">Supuestos prácticos</option>
              <option value="EXAM">Simulacros</option>
              <option value="REVIEW">Repasos</option>
              <option value="INITIAL">Prueba inicial</option>
              <option value="BOOKMARKS">Favoritas</option>
            </select>
          </div>
          @if (history.hasValue()) {
            @if (history.value().total > 0) {
              <app-session-list class="mt-2 block" [sessions]="history.value().items" />
              <app-pager [data]="history.value()" [(page)]="historyPage" />
            } @else {
              <app-empty title="No hay tests de este tipo">
                Cuando hagas uno, quedará guardado aquí.
              </app-empty>
            }
          } @else if (history.error()) {
            <app-load-error
              class="mt-3 block"
              [error]="history.error()"
              (retry)="history.reload()"
            />
          }
        </section>

        <a
          routerLink="/ajustes"
          class="mt-6 inline-flex min-h-11 items-center text-sm font-semibold text-brand-ink underline"
        >
          Borrar mi progreso y empezar de cero
        </a>
      } @else if (stats.error()) {
        <app-load-error class="mt-5 block" [error]="stats.error()" (retry)="stats.reload()" />
      } @else {
        <app-loading class="mt-5 block" />
      }
    </div>
  `,
})
export class StatsPage {
  protected readonly auth = inject(AuthService);

  protected readonly stats = httpResource<Statistics>(() => {
    const id = this.auth.oppositionId();
    return id && `/api/oppositions/${id}/statistics`;
  });
  protected readonly historyPage = signal(1);
  private readonly historyMode = signal<SessionMode | ''>('');
  protected readonly history = httpResource<Page<SessionSummary>>(() => {
    const oppositionId = this.auth.oppositionId();
    const mode = this.historyMode();
    if (!oppositionId) return undefined;
    return {
      url: '/api/sessions',
      params: { oppositionId, page: this.historyPage(), pageSize: 10, ...(mode && { mode }) },
    };
  });

  private readonly data = computed(() => (this.stats.hasValue() ? this.stats.value() : null));
  protected readonly accuracy = computed(() => {
    const totals = this.data()?.totals;
    return totals
      ? percent(totals.correctAnswers, totals.correctAnswers + totals.wrongAnswers)
      : null;
  });
  protected readonly weakTopics = computed(() => {
    const topics = new Map(this.data()?.topics.map((topic) => [topic.id, topic]));
    return (this.data()?.weakTopics ?? []).flatMap(({ topicId, correct, total, isProvisional }) => {
      const topic = topics.get(topicId);
      if (!topic) return [];
      const answers = `${correct} de las últimas ${total} respuestas`;
      return {
        topic,
        accuracy: percent(correct, total),
        detail: isProvisional ? `${answers}. Provisional` : answers,
      };
    });
  });
  /** The most frequent first. */
  protected readonly mistakes = computed(() => {
    const counts = Object.entries(this.data()?.mistakes ?? {}) as [MistakeReason, number][];
    const total = counts.reduce((sum, [, count]) => sum + count, 0);
    return counts
      .filter(([, count]) => count > 0)
      .sort(([, a], [, b]) => b - a)
      .map(([reason, count]) => ({
        label: MISTAKE_LABELS[reason],
        percent: percent(count, total),
        share: `${count} de ${plural(total, 'fallo', 'fallos')}`,
        advice: MISTAKE_ADVICE[reason],
      }));
  });
  /** Nothing is known about these, which is not the same as doing well. */
  protected readonly untouchedTopics = computed(() =>
    (this.data()?.topics ?? []).filter((topic) => this.topicAccuracy(topic) === null),
  );
  protected readonly untouchedLabel = computed(() =>
    plural(
      this.untouchedTopics().length,
      'tema sin ninguna respuesta',
      'temas sin ninguna respuesta',
    ),
  );
  protected readonly daily = computed<ChartPoint[]>(() =>
    (this.data()?.daily ?? []).map(({ day, correct, wrong }) => {
      const value = percent(correct, correct + wrong) ?? 0;
      return {
        label: formatDate(`${day}T00:00:00`, 'd MMM y', 'es'),
        value,
        display: `${value} %`,
        detail: `${correct} de ${plural(correct + wrong, 'respuesta', 'respuestas')}`,
      };
    }),
  );
  protected readonly exams = computed<ChartPoint[]>(() =>
    (this.data()?.exams ?? []).map((exam) => ({
      label: formatDate(exam.finishedAt ?? exam.startedAt, 'd MMM y, HH:mm', 'es'),
      value: exam.score ?? 0,
      display: formatNumber(exam.score ?? 0, 'es', '1.2-2'),
      detail: `${exam.correctCount} bien, ${exam.wrongCount} mal, ${exam.blankCount} en blanco`,
    })),
  );
  protected readonly maxScore = computed(() =>
    Math.max(...(this.data()?.exams ?? []).map((exam) => exam.maxScore ?? 10), 1),
  );
  protected readonly passLine = computed(() => {
    const passScore = this.data()?.exams.at(-1)?.passScore;
    return passScore === undefined ? undefined : { value: passScore, label: 'Aprobado' };
  });

  protected topicAccuracy(topic: TopicProgress): number | null {
    return percent(topic.correctAnswers, topic.correctAnswers + topic.wrongAnswers);
  }

  protected showMode(mode: SessionMode | ''): void {
    this.historyMode.set(mode);
    this.historyPage.set(1);
  }
}
