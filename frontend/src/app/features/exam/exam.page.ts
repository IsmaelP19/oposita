import { DecimalPipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { penaltyLabel, plural, TYPE_LABELS } from '../../core/labels';
import type { ExamSummary, QuestionType, Study } from '../../core/models';
import { StudyService } from '../../core/study.service';
import { NoOpposition } from '../../shared/no-opposition';
import { Empty, LoadError, Loading } from '../../shared/states';

@Component({
  selector: 'app-exam-page',
  imports: [DecimalPipe, Empty, LoadError, Loading, NoOpposition, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1 class="page-title">Simulacro</h1>
      <p class="mt-1.5 text-muted">Las mismas reglas que el examen. Las soluciones, al entregar.</p>

      @if (!auth.oppositionId()) {
        <app-no-opposition class="mt-5 block" />
      } @else if (data.hasValue()) {
        @if (data.value().exams.length > 1) {
          <div class="tabs mt-5" role="group" aria-label="Tipo de simulacro">
            @for (option of data.value().exams; track option.id) {
              <button
                type="button"
                class="tab"
                [class.tab-active]="option.id === exam()?.id"
                [attr.aria-pressed]="option.id === exam()?.id"
                (click)="chosenId.set(option.id)"
              >
                {{ option.name }}
              </button>
            }
          </div>
        }
        @if (exam(); as exam) {
          <section class="card mt-5" [attr.aria-label]="exam.name">
            <h2 class="text-xl">{{ exam.name }}</h2>
            <ul class="mt-4 space-y-2">
              @for (section of exam.sections; track $index) {
                <li class="flex items-baseline justify-between gap-3">
                  <span>
                    {{ section.name }}
                    <span class="text-sm text-muted">({{ typeLabel(section.questionType) }})</span>
                  </span>
                  <span class="tabular font-semibold">{{ section.questionCount }} preguntas</span>
                </li>
              }
            </ul>
            <dl
              class="mt-5 grid grid-cols-1 gap-x-6 gap-y-3 border-t border-line pt-5 sm:grid-cols-2"
            >
              <div>
                <dt class="text-sm text-muted">Tiempo</dt>
                <dd class="font-semibold">
                  {{
                    exam.durationMinutes
                      ? plural(exam.durationMinutes, 'minuto', 'minutos')
                      : 'Sin límite'
                  }}
                </dd>
              </div>
              <div>
                <dt class="text-sm text-muted">Aprobado</dt>
                <dd class="font-semibold">
                  {{ exam.passScore | number }} de {{ exam.maxScore | number }}
                </dd>
              </div>
              <div>
                <dt class="text-sm text-muted">Errores</dt>
                <dd class="font-semibold">
                  {{ penalty(exam.penaltyNumerator, exam.penaltyDenominator) }}
                </dd>
              </div>
              <div>
                <dt class="text-sm text-muted">En blanco</dt>
                <dd class="font-semibold">No restan</dd>
              </div>
            </dl>
          </section>

          @if (missing().length > 0) {
            <div class="notice mt-3 bg-warn-soft text-warn-ink">
              <p class="font-semibold">Faltan preguntas para completar este simulacro</p>
              @for (line of missing(); track line) {
                <p>{{ line }}</p>
              }
              @if (auth.isAdmin()) {
                <a class="mt-1 inline-block font-semibold underline" [routerLink]="importLink()">
                  Importar preguntas
                </a>
              }
            </div>
          }
          <button
            type="button"
            class="btn btn-primary mt-4 w-full"
            [disabled]="missing().length > 0 || study.starting()"
            (click)="start(exam)"
          >
            {{ study.starting() ? 'Preparando…' : 'Empezar simulacro' }}
          </button>
          <p class="hint text-center">
            Puedes dejar preguntas en blanco, volver atrás y cambiar respuestas antes de entregar.
          </p>
        } @else {
          <app-empty icon="exam" title="Esta oposición no tiene simulacros configurados">
            Se crean desde el banco de preguntas.
          </app-empty>
        }
        @if (data.value().opposition.officialUrl; as url) {
          <p class="mt-6 text-center text-sm">
            <a
              class="text-brand-ink underline"
              target="_blank"
              rel="noopener noreferrer"
              [href]="url"
            >
              Bases oficiales
              @if (data.value().opposition.officialReference; as reference) {
                ({{ reference }})
              }
            </a>
          </p>
        }
      } @else if (data.error()) {
        <app-load-error class="mt-5 block" [error]="data.error()" (retry)="data.reload()" />
      } @else {
        <app-loading class="mt-5 block" />
      }
    </div>
  `,
})
export class ExamPage {
  protected readonly auth = inject(AuthService);
  protected readonly study = inject(StudyService);
  protected readonly penalty = penaltyLabel;
  protected readonly plural = plural;

  protected readonly data = httpResource<Study>(() => {
    const id = this.auth.oppositionId();
    return id && `/api/oppositions/${id}/study`;
  });
  protected readonly chosenId = signal<string | null>(null);
  protected readonly exam = computed(() => {
    const exams = this.data.hasValue() ? this.data.value().exams : [];
    // The default exam comes first.
    return exams.find((exam) => exam.id === this.chosenId()) ?? exams[0];
  });
  protected readonly importLink = computed(() => [
    '/admin/oposiciones',
    this.auth.oppositionId(),
    'importar',
  ]);

  /** What the bank lacks for the chosen exam, by type of question. */
  protected readonly missing = computed(() => {
    const exam = this.exam();
    if (!exam || !this.data.hasValue()) return [];
    const available = this.data.value().availableByType;
    const needed = new Map<QuestionType, number>();
    for (const { questionType, questionCount } of exam.sections) {
      needed.set(questionType, (needed.get(questionType) ?? 0) + questionCount);
    }
    return [...needed]
      .filter(([type, count]) => (available[type] ?? 0) < count)
      .map(([type, count]) => `${TYPE_LABELS[type]}s: hay ${available[type] ?? 0} de ${count}.`);
  });

  protected typeLabel(type: QuestionType): string {
    return TYPE_LABELS[type].toLowerCase();
  }

  protected start(exam: ExamSummary): void {
    void this.study.start({ mode: 'EXAM', examConfigurationId: exam.id });
  }
}
