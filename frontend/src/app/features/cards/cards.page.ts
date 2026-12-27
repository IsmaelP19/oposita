import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { cardPlanLabel, plural } from '../../core/labels';
import type { CardSummary } from '../../core/models';
import { platform } from '../../core/platform';
import { Icon } from '../../shared/icon';
import { NoOpposition } from '../../shared/no-opposition';
import { Empty, LoadError, Loading } from '../../shared/states';

@Component({
  selector: 'app-cards-page',
  imports: [Empty, Icon, LoadError, Loading, NoOpposition, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1 class="page-title">Tarjetas</h1>
      <p class="mt-1.5 text-muted">
        Un dato en cada una. Piensa la respuesta, dale la vuelta y di si la sabías.
      </p>

      @if (!auth.oppositionId()) {
        <app-no-opposition class="mt-5 block" />
      } @else if (data.hasValue()) {
        @let cards = data.value();
        @if (cards.total === 0) {
          <app-empty class="mt-6 block" icon="cards" title="Esta oposición aún no tiene tarjetas">
            {{
              platform.web
                ? 'Se añaden en el banco de preguntas, en la pestaña «Tarjetas».'
                : 'Se añaden en el Mac y llegan aquí al combinar.'
            }}
          </app-empty>
        } @else {
          <section class="card mt-5" aria-labelledby="today-title">
            <h2 id="today-title" class="text-xl">Hoy</h2>
            @if (todayLabel(); as label) {
              <p class="mt-1 text-muted">{{ label }}</p>
              <a routerLink="estudiar" class="btn btn-primary mt-4 w-full sm:w-auto"> Empezar </a>
            } @else {
              <p class="mt-1 flex items-center gap-2 text-muted">
                <app-icon name="check" class="text-good-ink" />
                {{ cards.doneToday > 0 ? 'Las de hoy, hechas' : 'Hoy no te toca ninguna' }}
              </p>
            }
          </section>

          <section class="card mt-3" aria-labelledby="free-title">
            <h2 id="free-title" class="text-xl">Ver más</h2>
            <label class="label mt-3" for="topic">De qué tema</label>
            <select id="topic" class="field" (change)="topicId.set($any($event.target).value)">
              <option value="">Todos los temas</option>
              @for (topic of cards.topics; track topic.id) {
                <option [value]="topic.id">{{ topic.number }}. {{ topic.title }}</option>
              }
            </select>
            <div class="mt-4 grid grid-cols-2 gap-2 sm:flex">
              @for (size of sizes; track size) {
                <a
                  class="btn btn-secondary"
                  routerLink="estudiar"
                  [queryParams]="{ cuantas: size, tema: topicId() || null }"
                >
                  {{ size }} tarjetas
                </a>
              }
            </div>
          </section>

          <a
            routerLink="todas"
            class="card mt-3 flex items-center gap-3 !py-3.5 transition-colors hover:bg-raised"
          >
            <app-icon name="search" class="text-brand-ink" />
            <span class="min-w-0 flex-1">
              <span class="block font-semibold">Todas las tarjetas</span>
              <span class="block text-sm text-muted"
                >Consulta las {{ cards.total }}, por tema o por texto</span
              >
            </span>
            <app-icon name="next" class="text-muted" />
          </a>

          <section class="mt-8" aria-labelledby="topics-title">
            <h2 id="topics-title" class="text-xl">Por temas</h2>
            <ul class="mt-2 divide-y divide-line">
              @for (topic of cards.topics; track topic.id) {
                <li>
                  <a
                    routerLink="todas"
                    [queryParams]="{ tema: topic.id }"
                    class="flex items-center gap-3 py-3 transition-colors hover:text-brand-ink"
                  >
                    <span class="min-w-0 flex-1">
                      <span class="block font-medium">{{ topic.number }}. {{ topic.title }}</span>
                      <span class="block text-sm text-muted">{{ describe(topic) }}</span>
                    </span>
                    <app-icon name="next" class="text-muted" />
                  </a>
                </li>
              }
            </ul>
          </section>
        }
      } @else if (data.error()) {
        <app-load-error class="mt-5 block" [error]="data.error()" (retry)="data.reload()" />
      } @else {
        <app-loading class="mt-5 block" />
      }
    </div>
  `,
})
export class CardsPage {
  protected readonly auth = inject(AuthService);
  protected readonly platform = platform;
  protected readonly sizes = [10, 20];
  protected readonly topicId = signal('');

  protected readonly data = httpResource<CardSummary>(() => {
    const id = this.auth.oppositionId();
    return id && `/api/oppositions/${id}/cards`;
  });
  protected readonly todayLabel = computed(() =>
    this.data.hasValue() ? cardPlanLabel(this.data.value()) : '',
  );

  protected describe(topic: CardSummary['topics'][number]): string {
    const parts = [plural(topic.total, 'tarjeta', 'tarjetas')];
    if (topic.newCount > 0) parts.push(plural(topic.newCount, 'nueva', 'nuevas'));
    if (topic.due > 0) parts.push(`${topic.due} por repasar`);
    if (topic.consolidatedCount > 0) {
      parts.push(plural(topic.consolidatedCount, 'consolidada', 'consolidadas'));
    }
    return parts.join(' · ');
  }
}
