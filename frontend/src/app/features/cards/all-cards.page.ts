import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { plural } from '../../core/labels';
import type { ListedCard } from '../../core/models';
import { Icon } from '../../shared/icon';
import { NoOpposition } from '../../shared/no-opposition';
import { Empty, LoadError, Loading } from '../../shared/states';
import { matches } from '../../shared/plain-text';
import { CARD_STATES, CardItem } from './card-item';

const REPORTED = 'REPORTED';

/** Every card, to look something up. Studying them is in `DeckPage`. */
@Component({
  selector: 'app-all-cards-page',
  imports: [CardItem, Empty, Icon, LoadError, Loading, NoOpposition, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <a
        routerLink="/tarjetas"
        class="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-muted"
      >
        <app-icon name="back" class="!size-4" /> Tarjetas
      </a>
      <h1 class="page-title">Todas las tarjetas</h1>

      @if (!auth.oppositionId()) {
        <app-no-opposition class="mt-5 block" />
      } @else if (cards.hasValue()) {
        <div class="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-[3fr_3fr_2fr]">
          <input
            type="search"
            class="field"
            placeholder="Buscar en las tarjetas"
            aria-label="Buscar tarjetas"
            (input)="search.set($any($event.target).value)"
          />
          <select class="field" aria-label="Tema" (change)="topicId.set($any($event.target).value)">
            <option value="">Todos los temas</option>
            @for (topic of topics(); track topic.id) {
              <option [value]="topic.id" [selected]="topic.id === topicId()">
                {{ topic.number }}. {{ topic.title }}
              </option>
            }
          </select>
          <select class="field" aria-label="Estado" (change)="state.set($any($event.target).value)">
            <option value="">Todas</option>
            @for (item of states; track item[0]) {
              <option [value]="item[0]">{{ item[1].plural }}</option>
            }
            <option [value]="reported">Con aviso mío</option>
          </select>
        </div>
        <label class="mt-2 flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            class="check"
            [checked]="showAll()"
            (change)="showAll.set($any($event.target).checked)"
          />
          Mostrar las respuestas
        </label>
        <p class="mt-1 text-sm text-muted" aria-live="polite">{{ count() }}</p>

        <ul class="mt-1 divide-y divide-line">
          @for (card of shown(); track card.id) {
            <li class="py-4">
              <app-card-item
                [card]="card"
                [showTopic]="true"
                [alwaysOpen]="showAll()"
                (reportedChange)="cards.reload()"
              />
            </li>
          } @empty {
            <li>
              <app-empty icon="search" title="No hay tarjetas que mostrar">
                Prueba con otras palabras o cambia los filtros.
              </app-empty>
            </li>
          }
        </ul>
      } @else if (cards.error()) {
        <app-load-error class="mt-5 block" [error]="cards.error()" (retry)="cards.reload()" />
      } @else {
        <app-loading class="mt-5 block" />
      }
    </div>
  `,
})
export class AllCardsPage {
  protected readonly auth = inject(AuthService);
  protected readonly states = Object.entries(CARD_STATES);
  protected readonly reported = REPORTED;

  /** Query parameter: the topic to start with. */
  readonly tema = input<string>();
  protected readonly topicId = linkedSignal(() => this.tema() ?? '');
  protected readonly search = signal('');
  protected readonly state = signal('');
  protected readonly showAll = signal(false);

  protected readonly cards = httpResource<ListedCard[]>(() => {
    const id = this.auth.oppositionId();
    return id && `/api/oppositions/${id}/cards/all`;
  });
  private readonly all = computed(() => (this.cards.hasValue() ? this.cards.value() : []));
  protected readonly topics = computed(() => [
    ...new Map(
      this.all().map(({ topicId: id, topicNumber: number, topicTitle: title }) => [
        id,
        { id, number, title },
      ]),
    ).values(),
  ]);
  protected readonly shown = computed(() => {
    const [topicId, state, search] = [this.topicId(), this.state(), this.search()];
    return this.all().filter((card) => {
      if (topicId && card.topicId !== topicId) return false;
      if (state === REPORTED ? !card.reported : state && card.state !== state) return false;
      return matches(`${card.front} ${card.back}`, search);
    });
  });
  protected readonly count = computed(() => plural(this.shown().length, 'tarjeta', 'tarjetas'));
}
