import { HttpClient, httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  type ElementRef,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { toApiError } from '../../core/errors';
import { cardPlanLabel, plural } from '../../core/labels';
import type { CardSummary, StudyCard } from '../../core/models';
import { platform } from '../../core/platform';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../shared/icon';
import { ProgressBar } from '../../shared/progress-bar';
import { Empty, LoadError, Loading } from '../../shared/states';
import { ThemeToggle } from '../../shared/theme-toggle';
import { ReportQuestion } from '../session/report-question';

/** Cards one by one. Those not known come back at the end, until they are. */
@Component({
  selector: 'app-deck-page',
  imports: [Empty, Icon, LoadError, Loading, ProgressBar, ReportQuestion, RouterLink, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    <div class="flex min-h-dvh flex-col">
      <header class="sticky top-0 z-10 border-b border-line bg-bg pt-[env(safe-area-inset-top)]">
        <div class="mx-auto flex max-w-3xl items-center gap-1 px-2 py-1.5 md:px-6">
          <a [routerLink]="origin()" class="btn-icon" aria-label="Salir de las tarjetas">
            <app-icon name="close" class="size-6" />
          </a>
          <div class="min-w-0 flex-1 text-center">
            <h1 class="truncate font-sans text-sm font-semibold tracking-normal">Tarjetas</h1>
            @if (total() > 0) {
              <p class="tabular text-xs text-muted">{{ done() }} de {{ total() }}</p>
            }
          </div>
          <app-theme-toggle />
        </div>
        <app-progress-bar
          class="mx-auto max-w-3xl px-3 pb-2.5 md:px-8"
          label="Tarjetas hechas"
          [value]="done()"
          [max]="total()"
        />
      </header>

      <main
        class="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:px-8 md:py-8"
      >
        @if (card(); as card) {
          @for (turn of [turn()]; track turn) {
            <article
              #face
              tabindex="-1"
              class="card enter flex min-h-72 flex-col outline-none md:min-h-96"
            >
              <p class="flex flex-wrap gap-1.5">
                <span class="tag max-w-full !whitespace-normal">
                  {{ card.topicNumber }}. {{ card.topicTitle }}
                </span>
                @if (card.isNew && !missed().has(card.id)) {
                  <span class="tag tag-brand">Nueva</span>
                }
              </p>
              <h2
                class="my-auto py-6 text-center font-sans text-xl leading-snug font-semibold tracking-normal text-balance break-words whitespace-pre-line md:text-2xl"
              >
                {{ card.front }}
              </h2>
              <div aria-live="polite">
                @if (flipped()) {
                  <div class="enter border-t border-line pt-5 pb-2">
                    <p
                      class="text-center text-lg text-pretty break-words whitespace-pre-line md:text-xl"
                    >
                      {{ card.back }}
                    </p>
                    @if (card.source) {
                      <p class="mt-4 text-center text-sm break-words text-muted">
                        Fuente: {{ card.source }}
                      </p>
                    }
                  </div>
                }
              </div>
            </article>
          }
          <div class="mt-4">
            @if (flipped()) {
              <div class="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  class="btn btn-secondary"
                  [disabled]="busy()"
                  (click)="answer(false)"
                >
                  No la sabía
                </button>
                <button
                  type="button"
                  class="btn btn-primary"
                  [disabled]="busy()"
                  (click)="answer(true)"
                >
                  La sabía
                </button>
              </div>
              <app-report-question
                kind="cards"
                [questionId]="card.id"
                [reported]="reported().has(card.id)"
                (reportedChange)="noteReport(card.id, $event)"
              />
            } @else {
              <button type="button" class="btn btn-primary w-full" (click)="flip()">
                Ver la respuesta
              </button>
            }
            @if (platform.web) {
              <p class="mt-3 hidden text-center text-sm text-muted md:block">
                {{
                  flipped()
                    ? 'Con teclado: 1, no la sabía; 2, la sabía'
                    : 'Con teclado: espacio para darle la vuelta'
                }}
              </p>
            }
          </div>
        } @else if (cards.hasValue()) {
          @if (total() === 0) {
            <app-empty icon="check" title="No hay tarjetas que ver">
              Hoy no te toca ninguna más.
            </app-empty>
          } @else {
            <section class="card enter text-center" aria-live="polite">
              <h2 class="text-2xl">Hecho</h2>
              <p class="mt-2 text-lg">{{ result() }}</p>
              @if (left(); as left) {
                <p class="mt-1 text-muted">Para hoy te quedan {{ left }}.</p>
              }
            </section>
          }
          <div class="mt-4 grid gap-2.5 sm:grid-cols-2">
            <a [routerLink]="origin()" class="btn btn-secondary">
              {{ fromTopic() ? 'Volver al tema' : 'Más tarjetas' }}
            </a>
            <a routerLink="/" class="btn btn-primary">Ir a Inicio</a>
          </div>
        } @else if (cards.error()) {
          <app-load-error [error]="cards.error()" (retry)="cards.reload()" />
        } @else {
          <app-loading />
        }
      </main>
    </div>
  `,
})
export class DeckPage {
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly face = viewChild<ElementRef<HTMLElement>>('face');
  protected readonly platform = platform;

  /** Query parameter: only the cards of this topic. */
  readonly tema = input<string>();
  /** Query parameter: how many. Without it, those of today. */
  readonly cuantas = input<string>();
  /** Query parameter: `tema` when it was opened from the page of the topic. */
  readonly desde = input<string>();

  protected readonly fromTopic = computed(() => this.desde() === 'tema' && !!this.tema());
  protected readonly origin = computed(() =>
    this.fromTopic() ? ['/temas', this.tema()] : ['/tarjetas'],
  );

  protected readonly cards = httpResource<StudyCard[]>(() => {
    const id = this.auth.oppositionId();
    const [topicId, limit] = [this.tema(), this.cuantas()];
    return id
      ? {
          url: `/api/oppositions/${id}/cards/study`,
          params: { ...(topicId && { topicId }), ...(limit && { limit }) },
        }
      : undefined;
  });
  private readonly all = computed(() => (this.cards.hasValue() ? this.cards.value() : []));
  /** The first one is on the table. */
  private readonly pile = linkedSignal(() => this.all());
  protected readonly card = computed(() => this.pile().at(0));
  protected readonly total = computed(() => this.all().length);
  protected readonly done = computed(() => this.total() - this.pile().length);
  protected readonly missed = signal<ReadonlySet<string>>(new Set());
  protected readonly reported = linkedSignal<ReadonlySet<string>>(
    () => new Set(this.all().flatMap(({ id, reported }) => (reported ? [id] : []))),
  );
  /** Changes with every card, even if the same one comes back. */
  protected readonly turn = signal(0);
  protected readonly flipped = signal(false);
  protected readonly busy = signal(false);

  private readonly finished = computed(() => this.total() > 0 && this.pile().length === 0);
  private readonly summary = httpResource<CardSummary>(() =>
    this.finished() ? `/api/oppositions/${this.auth.oppositionId()}/cards` : undefined,
  );
  protected readonly left = computed(() =>
    this.summary.hasValue() ? cardPlanLabel(this.summary.value()) : '',
  );
  protected readonly result = computed(() => {
    const known = this.total() - this.missed().size;
    const cards = plural(this.total(), 'tarjeta', 'tarjetas');
    return known === this.total() ? `${cards}, y las sabías todas.` : `${cards}: sabías ${known}.`;
  });

  constructor() {
    // The buttons change place, so the keyboard would lose where it is.
    effect(() => {
      this.turn();
      const face = this.face();
      untracked(() => face?.nativeElement.focus({ preventScroll: true }));
    });
  }

  protected flip(): void {
    this.flipped.set(true);
    this.face()?.nativeElement.focus({ preventScroll: true });
  }

  protected async answer(known: boolean): Promise<void> {
    const card = this.card();
    if (!card || this.busy()) return;
    this.busy.set(true);
    try {
      await firstValueFrom(this.http.post(`/api/cards/${card.id}/answers`, { known }));
      if (!known) this.missed.update((ids) => new Set(ids).add(card.id));
      this.pile.update(([, ...rest]) => (known ? rest : [...rest, card]));
      this.flipped.set(false);
      this.turn.update((turn) => turn + 1);
      window.scrollTo({ top: 0 });
    } catch (error) {
      this.toast.error(toApiError(error).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected noteReport(id: string, reported: boolean): void {
    this.reported.update((ids) => {
      const next = new Set(ids);
      if (reported) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  protected onKey(event: KeyboardEvent): void {
    const { key, target } = event;
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    // They already do something with these keys.
    if (target instanceof Element && target.closest('a, button, input, textarea')) return;
    if (!this.card()) return;
    if (!this.flipped()) {
      if (key !== ' ' && key !== 'Enter') return;
      event.preventDefault();
      this.flip();
    } else if (key === '1' || key === '2') {
      void this.answer(key === '2');
    }
  }
}
