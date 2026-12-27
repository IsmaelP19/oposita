import { DecimalPipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { percent, plural } from '../../core/labels';
import type { Dashboard } from '../../core/models';
import { StudyService } from '../../core/study.service';
import { BankProgress } from '../../shared/bank-progress';
import { NoOpposition } from '../../shared/no-opposition';
import { ProgressBar } from '../../shared/progress-bar';
import { SessionList } from '../../shared/session-list';
import { Empty, LoadError, Loading } from '../../shared/states';
import { TopicList } from '../../shared/topic-list';
import { ExamDate } from './exam-date';
import { Today } from './today';

@Component({
  selector: 'app-dashboard-page',
  imports: [
    BankProgress,
    DecimalPipe,
    Empty,
    ExamDate,
    LoadError,
    Loading,
    NoOpposition,
    ProgressBar,
    RouterLink,
    SessionList,
    Today,
    TopicList,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-wide">
      @if (!auth.oppositionId()) {
        <app-no-opposition />
      } @else if (dashboard.hasValue()) {
        @let data = dashboard.value();
        <header>
          <p class="text-sm font-semibold text-muted">
            {{ data.opposition.organization }} · {{ data.opposition.year }}
          </p>
          <h1 class="page-title mt-1">{{ data.opposition.name }}</h1>
          <app-exam-date
            class="mt-1"
            [oppositionId]="data.opposition.id"
            [exam]="data.plan.exam"
            (changed)="dashboard.reload()"
          />
        </header>

        @if (data.inProgress; as test) {
          <section class="mt-3 rounded-3xl bg-brand p-5 text-on-brand md:p-7">
            <h2 class="text-2xl">Tienes un test a medias</h2>
            <p class="mt-1.5 opacity-90">
              {{ test.title }}: {{ test.answeredCount }} de {{ test.totalQuestions }} respondidas.
            </p>
            <div class="mt-5 flex flex-col gap-2 sm:flex-row">
              <a
                [routerLink]="['/test', test.id]"
                class="btn w-full bg-white text-[#4a30bf] hover:bg-white/90 sm:w-auto"
              >
                Continuar
              </a>
              @if (!data.initialTestDone && test.mode !== 'INITIAL') {
                <button
                  type="button"
                  class="btn w-full border border-white/50 enabled:hover:bg-white/10 sm:w-auto"
                  [disabled]="study.starting()"
                  (click)="initialTest()"
                >
                  Hacer la prueba inicial
                </button>
              }
            </div>
          </section>
        } @else if (!data.initialTestDone && data.totals.questionCount > 0) {
          <section class="mt-3 rounded-3xl bg-brand p-5 text-on-brand md:p-7">
            <h2 class="text-2xl">Haz la prueba inicial</h2>
            <p class="mt-1.5 opacity-90">
              Una pregunta de cada tema, para ver por dónde te conviene empezar.
            </p>
            <button
              type="button"
              class="btn mt-5 w-full bg-white text-[#4a30bf] enabled:hover:bg-white/90 sm:w-auto"
              [disabled]="study.starting()"
              (click)="initialTest()"
            >
              {{ study.starting() ? 'Preparando…' : 'Empezar la prueba' }}
            </button>
            <a
              routerLink="/guia"
              class="mt-2 flex min-h-11 items-center justify-center font-semibold underline sm:ml-4 sm:inline-flex"
            >
              Ver cómo funciona
            </a>
          </section>
        }

        @if (data.totals.questionCount > 0) {
          <app-today class="mt-4" [plan]="data.plan" [topics]="data.topics" />
        }

        <section class="card mt-3" aria-labelledby="summary-title">
          <h2 id="summary-title" class="sr-only">Resumen</h2>
          <dl class="grid grid-cols-3 divide-x divide-line">
            <div class="pr-3">
              <dt class="text-sm text-muted">Respondidas</dt>
              <dd class="mt-1 font-display text-2xl font-bold md:text-3xl">
                {{ answered() | number }}
              </dd>
            </div>
            <div class="px-3 md:px-5">
              <dt class="text-sm text-muted">Aciertos</dt>
              <dd class="mt-1 font-display text-2xl font-bold md:text-3xl">
                {{ accuracy() === null ? '—' : accuracy() + ' %' }}
              </dd>
            </div>
            <div class="pl-3 md:pl-5">
              <dt class="text-sm text-muted">Simulacros</dt>
              <dd class="mt-1 font-display text-2xl font-bold md:text-3xl">
                {{
                  data.exams.averageScore === null
                    ? '—'
                    : (data.exams.averageScore | number: '1.2-2')
                }}
              </dd>
              @if (data.exams.count > 0) {
                <dd class="text-xs text-muted">media de {{ data.exams.count }}</dd>
              }
            </div>
          </dl>
          @if (data.totals.questionCount > 0) {
            <app-bank-progress class="mt-5 border-t border-line pt-5" [totals]="data.totals" />
          }
        </section>

        <div class="mt-7 grid grid-cols-1 gap-7 lg:grid-cols-2">
          <section aria-labelledby="recent-title">
            <h2 id="recent-title" class="mb-2 text-xl">Últimos tests</h2>
            @if (data.recentSessions.length > 0) {
              <app-session-list [sessions]="data.recentSessions" />
            } @else {
              <app-empty title="Todavía no has hecho ningún test">
                Cuando termines uno, aquí verás el resultado.
              </app-empty>
            }
          </section>
          <section aria-labelledby="topics-title">
            <div class="mb-2 flex items-baseline justify-between gap-3">
              <h2 id="topics-title" class="text-xl">Progreso por temas</h2>
              <span class="text-sm text-muted">{{ startedLabel() }}</span>
            </div>
            <app-progress-bar
              class="mb-3"
              label="Preguntas acertadas del banco"
              [value]="data.totals.correctCount + data.totals.consolidatedCount"
              [max]="data.totals.questionCount"
            />
            <app-topic-list [topics]="data.topics" />
            <a routerLink="/temas" class="btn btn-secondary mt-2 w-full">Estudiar por temas</a>
          </section>
        </div>
      } @else if (dashboard.error()) {
        <app-load-error [error]="dashboard.error()" (retry)="dashboard.reload()" />
      } @else {
        <app-loading />
      }
    </div>
  `,
})
export class DashboardPage {
  protected readonly auth = inject(AuthService);
  protected readonly study = inject(StudyService);

  protected readonly dashboard = httpResource<Dashboard>(() => {
    const id = this.auth.oppositionId();
    return id && `/api/oppositions/${id}/dashboard`;
  });

  private readonly data = computed(() =>
    this.dashboard.hasValue() ? this.dashboard.value() : null,
  );
  protected readonly answered = computed(() => {
    const totals = this.data()?.totals;
    return totals ? totals.correctAnswers + totals.wrongAnswers : 0;
  });
  protected readonly accuracy = computed(() =>
    percent(this.data()?.totals.correctAnswers ?? 0, this.answered()),
  );
  protected readonly startedLabel = computed(() => {
    const topics = this.data()?.topics ?? [];
    const started = topics.filter((topic) => topic.correctAnswers + topic.wrongAnswers > 0);
    return `${started.length} de ${plural(topics.length, 'tema empezado', 'temas empezados')}`;
  });
  protected initialTest(): void {
    void this.study.start({ mode: 'INITIAL' });
  }
}
