import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { plural } from '../../core/labels';
import type { CaseProgress, Study, TopicProgress } from '../../core/models';
import { StudyService } from '../../core/study.service';
import { Icon } from '../../shared/icon';
import { NoOpposition } from '../../shared/no-opposition';
import { Empty, LoadError, Loading } from '../../shared/states';

const MAX_QUESTIONS = 200;

type Origin = 'TOPICS' | 'ALL' | 'CASES';

@Component({
  selector: 'app-practice-page',
  imports: [Empty, FormsModule, Icon, LoadError, Loading, NoOpposition, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1 class="page-title">Practicar</h1>
      <p class="mt-1.5 text-muted">Verás la solución y su explicación después de cada respuesta.</p>

      @if (!auth.oppositionId()) {
        <app-no-opposition class="mt-5 block" />
      } @else if (data.hasValue()) {
        <div class="mt-5 grid grid-cols-2 gap-2.5 md:hidden">
          <a routerLink="/simulacro" class="card !p-4 transition-colors hover:bg-raised">
            <app-icon name="exam" class="text-brand-ink" />
            <span class="mt-1.5 block font-semibold">Simulacro</span>
            <span class="block text-sm text-muted">Como el examen</span>
          </a>
          <a routerLink="/tarjetas" class="card !p-4 transition-colors hover:bg-raised">
            <app-icon name="cards" class="text-brand-ink" />
            <span class="mt-1.5 block font-semibold">Tarjetas</span>
            <span class="block text-sm text-muted">Datos sueltos</span>
          </a>
        </div>
        <div class="tabs mt-5" role="group" aria-label="Origen de las preguntas">
          @for (option of origins; track option.value) {
            <button
              type="button"
              class="tab"
              [class.tab-active]="origin() === option.value"
              [attr.aria-pressed]="origin() === option.value"
              (click)="origin.set(option.value)"
            >
              {{ option.label }}
            </button>
          }
        </div>

        <section class="card mt-3 space-y-5" aria-label="Opciones del test">
          @if (origin() !== 'CASES') {
            <fieldset>
              <legend class="label">Número de preguntas</legend>
              <div class="flex flex-wrap gap-2">
                @for (preset of presets; track preset) {
                  <button
                    type="button"
                    class="btn tabular min-w-14 border px-3"
                    [class]="
                      count() === preset
                        ? 'border-brand bg-brand text-on-brand'
                        : 'border-line hover:bg-raised'
                    "
                    [attr.aria-pressed]="count() === preset"
                    (click)="count.set(preset)"
                  >
                    {{ preset }}
                  </button>
                }
                <input
                  type="number"
                  class="field tabular !w-24"
                  aria-label="Otro número de preguntas"
                  min="1"
                  [max]="maxQuestions"
                  inputmode="numeric"
                  [ngModel]="count()"
                  (ngModelChange)="count.set($event)"
                />
              </div>
            </fieldset>
            <label class="flex min-h-8 items-center gap-3">
              <input type="checkbox" class="check" [(ngModel)]="randomOrder" />
              Orden aleatorio
            </label>
            <label class="flex min-h-8 items-center gap-3">
              <input type="checkbox" class="check" [(ngModel)]="onlyNew" />
              Solo preguntas que no he respondido nunca
            </label>
          }
          <label class="flex min-h-8 items-center gap-3">
            <input type="checkbox" class="check" [(ngModel)]="fromMemory" />
            <span>
              Responder de memoria
              <span class="block text-sm text-muted"
                >Las opciones salen tapadas hasta que las pidas.</span
              >
            </span>
          </label>
        </section>

        @if (origin() === 'TOPICS') {
          <section class="mt-6" aria-labelledby="topics-title">
            <div class="flex items-center justify-between gap-3">
              <h2 id="topics-title" class="text-xl">Temas</h2>
              <button type="button" class="btn btn-quiet btn-small" (click)="toggleAll()">
                {{ allSelected() ? 'Quitar todos' : 'Elegir todos' }}
              </button>
            </div>
            @if (data.value().topics.length === 0) {
              <app-empty title="Esta oposición aún no tiene temas">
                Añádelos desde el banco de preguntas.
              </app-empty>
            }
            <ul class="mt-2 divide-y divide-line">
              @for (topic of data.value().topics; track topic.id) {
                <li>
                  <label
                    class="-mx-2 flex min-h-14 items-center gap-3 rounded-xl px-2 py-2.5 transition-colors"
                    [class]="
                      topic.questionCount === 0
                        ? 'opacity-50'
                        : 'cursor-pointer hover:bg-raised has-checked:bg-brand-soft'
                    "
                  >
                    <input
                      type="checkbox"
                      class="check"
                      [disabled]="topic.questionCount === 0"
                      [checked]="selected().has(topic.id)"
                      (change)="toggle(topic)"
                    />
                    <span class="min-w-0 flex-1">
                      <span class="block font-medium">{{ topic.number }}. {{ topic.title }}</span>
                      <span class="block text-sm text-muted">{{ describe(topic) }}</span>
                    </span>
                  </label>
                </li>
              }
            </ul>
          </section>
        }

        @if (origin() === 'CASES') {
          @if (data.value().cases.length === 0) {
            <app-empty class="mt-6 block" title="Esta oposición aún no tiene supuestos prácticos">
              Se añaden al importar preguntas.
            </app-empty>
          } @else {
            <fieldset class="mt-6">
              <legend class="font-display text-xl font-bold">Supuestos prácticos</legend>
              <p class="mt-1 text-sm text-muted">Las preguntas salen todas y en su orden.</p>
              <ul class="mt-2 divide-y divide-line">
                @for (item of data.value().cases; track item.name) {
                  <li>
                    <label
                      class="-mx-2 flex min-h-14 cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-raised has-checked:bg-brand-soft"
                    >
                      <input
                        type="radio"
                        name="case"
                        class="check"
                        [checked]="caseName() === item.name"
                        (change)="caseName.set(item.name)"
                      />
                      <span class="min-w-0 flex-1">
                        <span class="block font-medium">{{ item.name }}</span>
                        <span class="block text-sm text-muted">{{
                          item.source ?? 'Supuesto propio, no es de un examen'
                        }}</span>
                        <span class="block text-sm text-muted">{{ describe(item) }}</span>
                      </span>
                    </label>
                  </li>
                }
              </ul>
            </fieldset>
          }
        }

        <div
          class="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-4 mt-5 border-t border-line bg-bg/95 px-4 py-3 md:bottom-0 md:-mx-8 md:px-8"
        >
          <p class="mb-2 text-center text-sm text-muted" aria-live="polite">{{ summary() }}</p>
          <button
            type="button"
            class="btn btn-primary w-full"
            [disabled]="testSize() === 0 || study.starting()"
            (click)="start()"
          >
            {{ study.starting() ? 'Preparando…' : 'Empezar' }}
          </button>
        </div>
      } @else if (data.error()) {
        <app-load-error class="mt-5 block" [error]="data.error()" (retry)="data.reload()" />
      } @else {
        <app-loading class="mt-5 block" />
      }
    </div>
  `,
})
export class PracticePage {
  protected readonly auth = inject(AuthService);
  protected readonly study = inject(StudyService);

  /** Query parameter: topic selected when the page opens. */
  readonly tema = input<string>();
  /** Query parameter: `supuestos` opens the practical cases. */
  readonly ver = input<string>();

  protected readonly presets = [10, 20, 30, 50];
  protected readonly maxQuestions = MAX_QUESTIONS;
  protected readonly origins: { value: Origin; label: string }[] = [
    { value: 'TOPICS', label: 'Por temas' },
    { value: 'ALL', label: 'Todo el temario' },
    { value: 'CASES', label: 'Supuestos' },
  ];
  protected readonly origin = signal<Origin>('TOPICS');
  protected readonly caseName = signal<string | null>(null);
  protected readonly count = signal<number | null>(20);
  protected readonly randomOrder = signal(true);
  protected readonly onlyNew = signal(false);
  protected readonly fromMemory = signal(false);
  protected readonly selected = signal<ReadonlySet<string>>(new Set());

  protected readonly data = httpResource<Study>(() => {
    const id = this.auth.oppositionId();
    return id && `/api/oppositions/${id}/study`;
  });
  private readonly topics = computed(() => (this.data.hasValue() ? this.data.value().topics : []));
  private readonly selectable = computed(() =>
    this.topics().filter((topic) => topic.questionCount > 0),
  );
  protected readonly allSelected = computed(
    () => this.selectable().length > 0 && this.selected().size === this.selectable().length,
  );

  private readonly chosenCase = computed(() =>
    this.data.hasValue()
      ? this.data.value().cases.find(({ name }) => name === this.caseName())
      : undefined,
  );

  private readonly available = computed(() =>
    this.topics()
      .filter((topic) => this.origin() === 'ALL' || this.selected().has(topic.id))
      .reduce((sum, topic) => sum + (this.onlyNew() ? topic.newCount : topic.questionCount), 0),
  );
  protected readonly testSize = computed(() => {
    if (this.origin() === 'CASES') return this.chosenCase()?.questionCount ?? 0;
    const count = this.count();
    if (count === null || !Number.isInteger(count) || count < 1 || count > MAX_QUESTIONS) return 0;
    return Math.min(count, this.available());
  });
  protected readonly summary = computed(() => {
    if (this.origin() === 'CASES') {
      return this.chosenCase()
        ? `${plural(this.testSize(), 'pregunta', 'preguntas')}, en orden`
        : 'Elige un supuesto.';
    }
    if (this.origin() === 'TOPICS' && this.selected().size === 0) return 'Elige al menos un tema.';
    if (this.available() === 0) return 'No hay preguntas con esas opciones.';
    if (this.testSize() === 0) return `Indica entre 1 y ${MAX_QUESTIONS} preguntas.`;
    const size = plural(this.testSize(), 'pregunta', 'preguntas');
    const limited = this.testSize() < (this.count() ?? 0) ? ' (todas las disponibles)' : '';
    const source =
      this.origin() === 'TOPICS'
        ? `de ${plural(this.selected().size, 'tema', 'temas')}`
        : 'de todo el temario';
    return `${size} ${source}${limited}`;
  });

  constructor() {
    effect(() => {
      if (this.ver() === 'supuestos') untracked(() => this.origin.set('CASES'));
    });
    effect(() => {
      const topic = this.selectable().find(({ id }) => id === this.tema());
      if (topic) untracked(() => this.selected.set(new Set([topic.id])));
    });
  }

  protected describe(topic: TopicProgress | CaseProgress): string {
    if (topic.questionCount === 0) return 'Sin preguntas todavía';
    const parts = [plural(topic.questionCount, 'pregunta', 'preguntas')];
    if (topic.newCount > 0) parts.push(plural(topic.newCount, 'nueva', 'nuevas'));
    if (topic.failedCount > 0) parts.push(plural(topic.failedCount, 'fallada', 'falladas'));
    return parts.join(' · ');
  }

  protected toggle(topic: TopicProgress): void {
    this.selected.update((current) => {
      const next = new Set(current);
      if (!next.delete(topic.id)) next.add(topic.id);
      return next;
    });
  }

  protected toggleAll(): void {
    this.selected.set(
      this.allSelected() ? new Set() : new Set(this.selectable().map((topic) => topic.id)),
    );
  }

  protected start(): void {
    const chosen = this.chosenCase();
    if (this.origin() === 'CASES') {
      if (chosen) {
        void this.study.start({
          mode: 'CASE',
          caseName: chosen.name,
          fromMemory: this.fromMemory(),
        });
      }
      return;
    }
    void this.study.start({
      mode: this.origin() === 'TOPICS' ? 'TOPICS' : 'RANDOM',
      topicIds: this.origin() === 'TOPICS' ? [...this.selected()] : undefined,
      questionCount: this.testSize(),
      randomOrder: this.randomOrder(),
      onlyNew: this.onlyNew(),
      fromMemory: this.fromMemory(),
    });
  }
}
