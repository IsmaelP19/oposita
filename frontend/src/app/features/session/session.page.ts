import { HttpClient, httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { toApiError } from '../../core/errors';
import { CONFIDENCE_LABELS, formatClock, plural } from '../../core/labels';
import type { Confidence, Correction, Session, SessionQuestion } from '../../core/models';
import { StudyService } from '../../core/study.service';
import { ToastService } from '../../core/toast.service';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Icon } from '../../shared/icon';
import { ProgressBar } from '../../shared/progress-bar';
import { LoadError, Loading } from '../../shared/states';
import { ThemeToggle } from '../../shared/theme-toggle';
import { AnswerQueue } from './answer-queue';
import { Explanation } from './explanation';
import { MistakeReasonPicker } from './mistake-reason';
import { QuestionOptions } from './question-options';

/** Longer tests show a plain bar, since the segments would be too thin. */
const MAX_SEGMENTS = 60;
const LOW_TIME_MS = 5 * 60_000;

interface GivenAnswer {
  selectedIndex: number | null;
  /** Not for blanks. */
  confidence?: Confidence;
}

const isOpen = (question: SessionQuestion) => question.selectedIndex === null;
/** Neither answered nor skipped. */
const isNew = (question: SessionQuestion) => isOpen(question) && !question.leftBlank;

/** Takes a test: practice, corrected as you go, or a mock exam. */
@Component({
  selector: 'app-session-page',
  imports: [
    ConfirmDialog,
    Explanation,
    Icon,
    LoadError,
    Loading,
    MistakeReasonPicker,
    ProgressBar,
    QuestionOptions,
    ThemeToggle,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKey($event)',
    '(window:online)': 'queue.flush()',
  },
  template: `
    @if (session(); as test) {
      <div class="flex min-h-dvh flex-col">
        <header class="sticky top-0 z-10 border-b border-line bg-bg pt-[env(safe-area-inset-top)]">
          <div class="mx-auto flex max-w-3xl items-center gap-1 px-2 py-1.5 md:px-6">
            <button
              type="button"
              class="btn-icon"
              aria-label="Salir del test"
              (click)="exit.showModal()"
            >
              <app-icon name="close" class="size-6" />
            </button>
            <div class="min-w-0 flex-1 text-center">
              <h1 class="truncate font-sans text-sm font-semibold tracking-normal">
                {{ test.title }}
              </h1>
              <p class="tabular text-xs text-muted">
                Pregunta {{ index() + 1 }} de {{ test.totalQuestions }}
              </p>
            </div>
            <app-theme-toggle />
            @if (!test.immediateFeedback) {
              <span
                class="tabular rounded-lg px-2 py-1 text-sm font-semibold"
                [class]="lowTime() ? 'bg-bad-soft text-bad-ink' : 'text-muted'"
                [attr.aria-label]="(test.deadlineAt ? 'Tiempo restante: ' : 'Tiempo: ') + clock()"
              >
                {{ clock() }}
              </span>
            }
            <button
              type="button"
              class="btn-icon"
              aria-label="Hoja de respuestas"
              (click)="sheet.showModal()"
            >
              <app-icon name="sheet" class="size-6" />
            </button>
          </div>
          @if (test.totalQuestions <= maxSegments) {
            <div class="mx-auto flex max-w-3xl gap-0.5 px-3 pb-2.5 md:px-8" aria-hidden="true">
              @for (item of test.questions; track item.id) {
                <span
                  class="h-1.5 flex-1 rounded-full transition-colors duration-200 {{
                    segment(item)
                  }}"
                ></span>
              }
            </div>
          } @else {
            <app-progress-bar
              class="mx-auto max-w-3xl px-3 pb-2.5 md:px-8"
              label="Preguntas respondidas"
              [value]="answeredCount()"
              [max]="test.totalQuestions"
            />
          }
        </header>

        @if (queue.state() === 'error') {
          <div role="alert" class="bg-warn-soft px-4 py-2 text-center text-sm text-warn-ink">
            Hay respuestas sin guardar.
            <button type="button" class="min-h-9 px-1 font-bold underline" (click)="queue.flush()">
              Reintentar
            </button>
          </div>
        }

        @if (question(); as question) {
          <main class="mx-auto w-full max-w-3xl flex-1 px-4 py-5 md:px-8 md:py-8">
            @for (current of [question]; track current.id) {
              <article class="enter">
                <p class="flex flex-wrap items-center gap-1.5">
                  @if (sectionName(); as name) {
                    <span class="tag tag-brand">{{ name }}</span>
                  }
                  <span class="tag max-w-full !whitespace-normal">
                    {{ current.topicNumber }}. {{ current.topicTitle }}
                  </span>
                  @if (current.questionId) {
                    <button
                      type="button"
                      class="btn-icon ml-auto -my-2"
                      [class.!text-brand-ink]="current.bookmarked"
                      [attr.aria-pressed]="current.bookmarked"
                      aria-label="Favorita"
                      (click)="toggleBookmark(current)"
                    >
                      <app-icon name="bookmark" [filled]="current.bookmarked" />
                    </button>
                  }
                </p>
                <h2
                  #statement
                  tabindex="-1"
                  class="mt-3 font-sans text-xl leading-snug font-semibold tracking-normal text-pretty break-words whitespace-pre-line md:text-2xl"
                >
                  {{ current.statement }}
                </h2>
                @if (optionsHidden()) {
                  <div class="mt-5 rounded-2xl border-2 border-dashed border-line p-5 text-center">
                    <p class="text-muted">Piensa la respuesta antes de ver las opciones.</p>
                    <button type="button" class="btn btn-primary mt-4" (click)="reveal()">
                      Ver opciones
                    </button>
                  </div>
                } @else {
                  @if (!current.correction) {
                    <div class="tabs mt-5" role="group" aria-label="Seguridad al responder">
                      @for (option of confidences; track option.value) {
                        <button
                          type="button"
                          class="tab min-h-11"
                          [class.tab-active]="confidence() === option.value"
                          [attr.aria-pressed]="confidence() === option.value"
                          [disabled]="pending() !== null"
                          (click)="setConfidence(option.value)"
                        >
                          {{ option.label }}
                        </button>
                      }
                    </div>
                  }
                  <app-question-options
                    class="mt-3 block"
                    [question]="current"
                    [interactive]="!current.correction"
                    [pending]="pending()"
                    (choose)="choose($event)"
                  />
                }
              </article>
            }

            <div aria-live="polite">
              @if (question.correction; as correction) {
                <section class="enter mt-5 rounded-2xl border border-line bg-surface p-4 md:p-5">
                  <h3
                    class="mb-2 text-lg"
                    [class]="correction.isCorrect ? 'text-good-ink' : 'text-bad-ink'"
                  >
                    {{ correction.isCorrect ? 'Correcta' : 'Incorrecta' }}
                  </h3>
                  @if (correction.isCorrect && question.confidence === 'GUESS') {
                    <p class="mb-3 text-sm text-muted">
                      Has acertado al azar: no cuenta como sabida y volverá pronto.
                    </p>
                  } @else if (correction.isCorrect && question.confidence === 'UNSURE') {
                    <p class="mb-3 text-sm text-muted">
                      Como dudabas, el próximo repaso no se aleja más.
                    </p>
                  } @else if (correction.isCorrect === false) {
                    <app-mistake-reason
                      class="mb-4 border-b border-line pb-4"
                      [sessionId]="test.id"
                      [questionId]="question.id"
                      [reason]="question.mistakeReason"
                      (reasonChange)="patch(question.id, { mistakeReason: $event })"
                    />
                  }
                  <app-explanation
                    [correction]="correction"
                    [questionId]="question.questionId"
                    [reported]="question.reported"
                    (reportedChange)="patch(question.id, { reported: $event })"
                  />
                </section>
              }
            </div>
            @if (!test.immediateFeedback && question.selectedIndex !== null) {
              <button type="button" class="btn btn-quiet btn-small mt-3" (click)="mark(null)">
                Dejar en blanco
              </button>
            }
          </main>

          <footer
            class="sticky bottom-0 z-10 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)]"
          >
            <div class="mx-auto flex max-w-3xl gap-2.5 px-4 py-3 md:px-8">
              <button
                type="button"
                class="btn btn-secondary !px-4"
                aria-label="Pregunta anterior"
                [disabled]="index() === 0"
                (click)="go(index() - 1)"
              >
                <app-icon name="back" />
              </button>
              @if (nextIndex(); as target) {
                <button
                  #next
                  type="button"
                  class="btn flex-1"
                  [class]="
                    test.immediateFeedback && !question.correction ? 'btn-secondary' : 'btn-primary'
                  "
                  [disabled]="pending() !== null"
                  (click)="go(target)"
                >
                  Siguiente
                </button>
              } @else {
                <button
                  #next
                  type="button"
                  class="btn btn-primary flex-1"
                  [disabled]="finishing() || pending() !== null"
                  (click)="requestFinish()"
                >
                  {{ finishing() ? 'Corrigiendo…' : finishLabel() }}
                </button>
              }
            </div>
          </footer>
        }
      </div>
    } @else if (resource.error()) {
      <div class="page">
        <app-load-error [error]="resource.error()" (retry)="resource.reload()" />
        <button type="button" class="btn btn-quiet mt-3 w-full" (click)="leave()">
          Volver al inicio
        </button>
      </div>
    } @else {
      <app-loading class="page block" />
    }

    <!-- Answer sheet -->
    <dialog
      #sheet
      class="modal modal-sheet"
      aria-labelledby="sheet-title"
      (click)="$event.target === sheet && sheet.close()"
    >
      <div class="flex items-center justify-between gap-3">
        <h2 id="sheet-title" class="text-xl">Hoja de respuestas</h2>
        <button type="button" class="btn-icon -mr-2" aria-label="Cerrar" (click)="sheet.close()">
          <app-icon name="close" />
        </button>
      </div>
      <p class="text-sm text-muted">
        {{ answeredCount() }} respondidas, {{ blankCount() }}
        {{ session()?.immediateFeedback ? 'sin responder' : 'en blanco' }}
      </p>
      <div class="mt-4 max-h-[50dvh] space-y-4 overflow-y-auto p-1">
        @for (section of sheetSections(); track $index) {
          <section>
            <h3 class="mb-2 font-sans text-sm font-semibold tracking-normal text-muted">
              {{ section.name }}
            </h3>
            <ol class="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5">
              @for (item of section.questions; track item.id) {
                <li>
                  <button
                    type="button"
                    class="bubble tabular !size-11 {{ sheetState(item).style }}"
                    [class.outline-3]="item.position === index()"
                    [class.outline-offset-1]="item.position === index()"
                    [class.outline-ink]="item.position === index()"
                    [attr.aria-current]="item.position === index() ? 'true' : null"
                    [attr.aria-label]="
                      'Pregunta ' + (item.position + 1) + ', ' + sheetState(item).label
                    "
                    (click)="sheet.close(); go(item.position)"
                  >
                    {{ item.position + 1 }}
                  </button>
                </li>
              }
            </ol>
          </section>
        }
      </div>
      <button
        type="button"
        class="btn btn-primary mt-5 w-full"
        [disabled]="finishing()"
        (click)="sheet.close(); requestFinish()"
      >
        {{ finishLabel() }}
      </button>
    </dialog>

    <!-- Exit options -->
    <dialog
      #exit
      class="modal modal-sheet"
      aria-labelledby="exit-title"
      (click)="$event.target === exit && exit.close()"
    >
      <h2 id="exit-title" class="text-xl">¿Salir del test?</h2>
      <p class="mt-2 text-muted">
        Tus respuestas están guardadas.
        @if (session()?.deadlineAt) {
          El tiempo seguirá corriendo mientras estés fuera.
        }
      </p>
      <div class="mt-5 grid grid-cols-1 gap-2">
        <button type="button" class="btn btn-primary" (click)="exit.close()">Seguir aquí</button>
        <button type="button" class="btn btn-secondary" (click)="exit.close(); leave()">
          Continuar en otro momento
        </button>
        @if (session()?.immediateFeedback && answeredCount() > 0) {
          <button type="button" class="btn btn-secondary" (click)="exit.close(); finish()">
            Terminar y ver el resultado
          </button>
        }
        <button type="button" class="btn btn-danger" (click)="exit.close(); abandon()">
          Abandonar el test
        </button>
      </div>
    </dialog>

    <app-confirm-dialog
      #confirmFinish
      heading="¿Entregar el examen?"
      confirmLabel="Entregar"
      cancelLabel="Seguir revisando"
    >
      @if (blankCount() > 0) {
        Has dejado {{ blankLabel() }} en blanco. No restan, pero tampoco suman.
      } @else {
        Has respondido todas las preguntas.
      }
      Después de entregar no podrás cambiar nada.
    </app-confirm-dialog>

    <app-confirm-dialog
      #confirmBlanks
      heading="¿Terminar el test?"
      confirmLabel="Terminar"
      cancelLabel="Volver a ellas"
    >
      @if (blankLabel() === '1 pregunta') {
        Te queda 1 pregunta sin responder. Contará en blanco y, si la has saltado, irá a Errores
        para que la repases.
      } @else {
        Te quedan {{ blankLabel() }} sin responder. Contarán en blanco, y las que hayas saltado irán
        a Errores para que las repases.
      }
    </app-confirm-dialog>

    <app-confirm-dialog
      #confirmAbandon
      heading="¿Abandonar el test?"
      confirmLabel="Abandonar"
      [danger]="true"
    >
      @if (session()?.immediateFeedback) {
        No aparecerá entre tus resultados, pero las respuestas ya corregidas seguirán contando.
      } @else {
        Se descartarán tus respuestas y no obtendrás nota.
      }
    </app-confirm-dialog>
  `,
})
export class SessionPage {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly study = inject(StudyService);

  /** Route parameter. */
  readonly id = input.required<string>();

  protected readonly maxSegments = MAX_SEGMENTS;
  private readonly statement = viewChild<ElementRef<HTMLElement>>('statement');
  private readonly next = viewChild<ElementRef<HTMLButtonElement>>('next');
  private readonly confirmFinish = viewChild.required<ConfirmDialog>('confirmFinish');
  private readonly confirmBlanks = viewChild.required<ConfirmDialog>('confirmBlanks');
  private readonly confirmAbandon = viewChild.required<ConfirmDialog>('confirmAbandon');

  /** Server time minus device time, measured when the test loads. */
  private readonly clockOffset = signal(0);
  private readonly now = signal(Date.now());

  protected readonly resource = httpResource<Session>(() => `/api/sessions/${this.id()}`, {
    parse: (raw) => {
      const session = raw as Session;
      this.clockOffset.set(Date.parse(session.serverTime) - Date.now());
      return session;
    },
  });
  protected readonly session = computed(() => {
    const session = this.resource.hasValue() ? this.resource.value() : null;
    return session?.status === 'IN_PROGRESS' ? session : null;
  });

  protected readonly index = signal(0);
  protected readonly question = computed(() => this.session()?.questions[this.index()]);
  protected readonly pending = signal<number | null>(null);
  protected readonly finishing = signal(false);
  protected readonly confidences = (Object.keys(CONFIDENCE_LABELS) as Confidence[]).map(
    (value) => ({ value, label: CONFIDENCE_LABELS[value] }),
  );
  /** Chosen in this visit, by question. */
  private readonly chosen = signal<ReadonlyMap<string, Confidence>>(new Map());
  protected readonly confidence = computed(() => {
    const question = this.question();
    return (question && (this.chosen().get(question.id) ?? question.confidence)) ?? 'SURE';
  });
  /** Questions whose options were asked for in this visit. */
  private readonly revealed = signal<ReadonlySet<string>>(new Set());
  protected readonly optionsHidden = computed(() => {
    const question = this.question();
    return !!question?.hideOptions && isOpen(question) && !this.revealed().has(question.id);
  });
  private positioned = false;

  protected readonly answeredCount = computed(
    () => this.session()?.questions.filter((q) => !isOpen(q)).length ?? 0,
  );
  protected readonly blankCount = computed(
    () => (this.session()?.totalQuestions ?? 0) - this.answeredCount(),
  );
  protected readonly blankLabel = computed(() =>
    plural(this.blankCount(), 'pregunta', 'preguntas'),
  );
  protected readonly finishLabel = computed(() =>
    this.session()?.immediateFeedback ? 'Ver resultado' : 'Entregar',
  );
  /**
   * The question after this one, or null when it is time to finish. In practice,
   * once all have been seen, it goes only through the ones skipped.
   */
  protected readonly nextIndex = computed(() => {
    const session = this.session();
    if (!session) return null;
    const index = this.index();
    const following = session.questions.slice(index + 1);
    const seenAll =
      session.immediateFeedback && !session.questions.some((q) => q.position !== index && isNew(q));
    const next = seenAll ? following.find(isOpen) : following[0];
    return next?.position ?? null;
  });
  protected readonly sectionName = computed(
    () => this.session()?.rules?.sections[this.question()?.sectionPosition ?? 0]?.name,
  );
  protected readonly sheetSections = computed(() => {
    const session = this.session();
    if (session && !session.rules) return [{ name: 'Preguntas', questions: session.questions }];
    return (session?.rules?.sections ?? []).map((section, position) => ({
      name: section.name,
      questions: session!.questions.filter((q) => q.sectionPosition === position),
    }));
  });

  private readonly remaining = computed(() => {
    const deadline = this.session()?.deadlineAt;
    return deadline ? Date.parse(deadline) - this.now() - this.clockOffset() : null;
  });
  protected readonly lowTime = computed(() => {
    const remaining = this.remaining();
    return remaining !== null && remaining < LOW_TIME_MS;
  });
  protected readonly clock = computed(() => {
    const session = this.session();
    if (!session) return '';
    return formatClock(
      this.remaining() ?? this.now() + this.clockOffset() - Date.parse(session.startedAt),
    );
  });

  protected readonly queue = new AnswerQueue<GivenAnswer>(async (questionId, answer) => {
    try {
      await this.send(questionId, answer);
    } catch (error) {
      if (toApiError(error).code === 'SESSION_CLOSED') return this.showResult();
      throw error;
    }
  });

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));

    effect(() => {
      if (!this.resource.hasValue()) return;
      const { status, questions } = this.resource.value();
      untracked(() => {
        if (status !== 'IN_PROGRESS') {
          void this.showResult();
        } else if (!this.positioned) {
          this.positioned = true;
          const resume = questions.find(isNew) ?? questions.find(isOpen) ?? questions.at(-1);
          this.index.set(resume?.position ?? 0);
        }
      });
    });

    effect(() => {
      const remaining = this.remaining();
      if (remaining !== null && remaining <= 0) untracked(() => void this.finish(true));
    });
  }

  protected segment(item: SessionQuestion): string {
    if (item.correction) return item.correction.isCorrect ? 'bg-good' : 'bg-bad';
    if (item.position === this.index()) return 'bg-ink';
    return item.selectedIndex === null ? 'bg-line' : 'bg-brand';
  }

  protected sheetState(item: SessionQuestion): { style: string; label: string } {
    if (item.correction) {
      return item.correction.isCorrect
        ? { style: 'bubble-good', label: 'acertada' }
        : { style: 'bubble-bad', label: 'fallada' };
    }
    if (!isOpen(item)) return { style: 'bubble-marked', label: 'respondida' };
    return {
      style: '',
      label: this.session()?.immediateFeedback ? 'sin responder' : 'en blanco',
    };
  }

  protected go(index: number): void {
    const total = this.session()?.totalQuestions ?? 0;
    if (index < 0 || index >= total || this.pending() !== null) return;
    if (index !== this.index()) this.skip();
    this.index.set(index);
    window.scrollTo({ top: 0 });
    // Moves screen readers and the keyboard to the new question.
    setTimeout(() => this.statement()?.nativeElement.focus({ preventScroll: true }));
  }

  protected setConfidence(confidence: Confidence): void {
    const question = this.question();
    if (!question) return;
    this.chosen.update((chosen) => new Map(chosen).set(question.id, confidence));
    // An exam answer can still change, and so can this.
    if (question.selectedIndex !== null) this.mark(question.selectedIndex);
  }

  protected reveal(): void {
    const question = this.question();
    if (!question) return;
    this.revealed.update((revealed) => new Set(revealed).add(question.id));
    // The button that had the focus is gone.
    this.statement()?.nativeElement.focus({ preventScroll: true });
  }

  protected choose(option: number): void {
    if (this.optionsHidden()) return;
    if (this.session()?.immediateFeedback) void this.answer(option);
    else this.mark(option);
  }

  /** Practice: notes that the question was reached, so it can be answered later. */
  private skip(): void {
    const question = this.question();
    if (!this.session()?.immediateFeedback || !question || !isNew(question)) return;
    this.patch(question.id, { leftBlank: true });
    this.queue.set(question.id, { selectedIndex: null });
  }

  /** Practice: waits for the correction. */
  private async answer(option: number): Promise<void> {
    const question = this.question();
    if (!question || question.correction || this.pending() !== null) return;
    this.pending.set(option);
    try {
      const reply = await this.send(question.id, {
        selectedIndex: option,
        confidence: this.confidence(),
      });
      this.patch(question.id, { ...reply, leftBlank: false });
      setTimeout(() => this.next()?.nativeElement.focus({ preventScroll: true }));
    } catch (error) {
      const { code, message } = toApiError(error);
      if (code === 'SESSION_CLOSED') await this.showResult();
      else this.toast.error(message);
    } finally {
      this.pending.set(null);
    }
  }

  /** Exam: shown at once and saved in the background. */
  protected mark(option: number | null): void {
    const question = this.question();
    if (!question || this.finishing()) return;
    const confidence = this.confidence();
    this.patch(question.id, {
      selectedIndex: option,
      confidence: option === null ? null : confidence,
    });
    this.queue.set(
      question.id,
      option === null ? { selectedIndex: null } : { selectedIndex: option, confidence },
    );
  }

  protected async requestFinish(): Promise<void> {
    const session = this.session();
    if (!session) return;
    if (!session.immediateFeedback) {
      if (await this.confirmFinish().ask()) await this.finish();
      return;
    }
    this.skip();
    const firstOpen = session.questions.findIndex(isOpen);
    if (firstOpen === -1 || (await this.confirmBlanks().ask())) await this.finish();
    else this.go(firstOpen);
  }

  protected async finish(timeUp = false): Promise<void> {
    if (this.finishing()) return;
    this.finishing.set(true);
    try {
      // When time is up the server no longer takes answers, so do not insist.
      if (!(await this.queue.flush()) && !timeUp) {
        this.toast.error('No se han podido guardar todas las respuestas. Inténtalo de nuevo.');
        return;
      }
      await firstValueFrom(this.http.post(`/api/sessions/${this.id()}/finish`, {}));
      if (timeUp) this.toast.info('Se ha acabado el tiempo. Hemos entregado tu examen.');
      await this.showResult();
    } catch (error) {
      this.toast.error(toApiError(error).message);
    } finally {
      this.finishing.set(false);
    }
  }

  protected async abandon(): Promise<void> {
    if (!(await this.confirmAbandon().ask())) return;
    try {
      await firstValueFrom(this.http.post(`/api/sessions/${this.id()}/abandon`, {}));
      this.leave();
    } catch (error) {
      this.toast.error(toApiError(error).message);
    }
  }

  protected leave(): void {
    void this.router.navigate(['/']);
  }

  protected async toggleBookmark(question: SessionQuestion): Promise<void> {
    if (!question.questionId) return;
    this.patch(question.id, {
      bookmarked: await this.study.toggleBookmark(question.questionId, question.bookmarked),
    });
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) {
      return;
    }
    const question = this.question();
    if (!question) return;
    if (event.key === 'ArrowLeft') this.go(this.index() - 1);
    if (event.key === 'ArrowRight') this.go(this.index() + 1);
    const option = /^[1-9]$/.test(event.key)
      ? Number(event.key) - 1
      : /^[a-i]$/i.test(event.key)
        ? event.key.toLowerCase().charCodeAt(0) - 97
        : -1;
    if (option >= 0 && option < question.options.length) this.choose(option);
  }

  private async showResult(): Promise<void> {
    await this.router.navigate(['/test', this.id(), 'resultado'], { replaceUrl: true });
  }

  private send(questionId: string, answer: GivenAnswer) {
    return firstValueFrom(
      this.http.put<{
        selectedIndex: number | null;
        confidence: Confidence | null;
        correction: Correction | null;
      }>(`/api/sessions/${this.id()}/questions/${questionId}/answer`, answer),
    );
  }

  protected patch(questionId: string, changes: Partial<SessionQuestion>): void {
    this.resource.update(
      (session) =>
        session && {
          ...session,
          questions: session.questions.map((q) => (q.id === questionId ? { ...q, ...changes } : q)),
        },
    );
  }
}
