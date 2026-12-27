import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { plural } from '../../core/labels';
import type { CardSummary, Study, TopicProgress } from '../../core/models';
import { Icon } from '../../shared/icon';
import { NoOpposition } from '../../shared/no-opposition';
import { matches } from '../../shared/plain-text';
import { ProgressBar } from '../../shared/progress-bar';
import { Empty, LoadError, Loading } from '../../shared/states';

/** Every topic, to choose what to study. */
@Component({
  selector: 'app-topics-page',
  imports: [Empty, Icon, LoadError, Loading, NoOpposition, ProgressBar, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1 class="page-title">Temas</h1>
      <p class="mt-1.5 text-muted">El resumen de cada tema, sus enlaces, sus tarjetas y su test.</p>

      @if (!auth.oppositionId()) {
        <app-no-opposition class="mt-5 block" />
      } @else if (data.hasValue()) {
        @if (data.value().topics.length === 0) {
          <app-empty class="mt-5 block" title="Esta oposición aún no tiene temas">
            Añádelos desde el banco de preguntas.
          </app-empty>
        } @else {
          <input
            type="search"
            class="field mt-5"
            placeholder="Buscar un tema o un punto del temario"
            aria-label="Buscar temas"
            (input)="search.set($any($event.target).value)"
          />
          <ol class="mt-3 divide-y divide-line">
            @for (topic of shown(); track topic.id) {
              <li>
                <a
                  [routerLink]="['/temas', topic.id]"
                  class="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3.5 transition-colors hover:bg-raised"
                >
                  <span
                    class="tabular flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-sm font-bold text-brand-ink"
                    >{{ topic.number }}</span
                  >
                  <span class="min-w-0 flex-1">
                    <span class="block font-semibold">{{ topic.title }}</span>
                    <span class="mt-0.5 block text-sm text-muted">{{ describe(topic) }}</span>
                    @if (topic.questionCount > 0) {
                      <app-progress-bar
                        class="mt-2"
                        [label]="'Preguntas acertadas del tema ' + topic.number"
                        [value]="right(topic)"
                        [max]="topic.questionCount"
                      />
                    }
                  </span>
                  <app-icon name="next" class="text-muted" />
                </a>
              </li>
            } @empty {
              <li>
                <app-empty icon="search" title="Ningún tema coincide">
                  Prueba con otras palabras.
                </app-empty>
              </li>
            }
          </ol>
        }
      } @else if (data.error()) {
        <app-load-error class="mt-5 block" [error]="data.error()" (retry)="data.reload()" />
      } @else {
        <app-loading class="mt-5 block" />
      }
    </div>
  `,
})
export class TopicsPage {
  protected readonly auth = inject(AuthService);
  protected readonly search = signal('');

  protected readonly data = httpResource<Study>(() => {
    const id = this.auth.oppositionId();
    return id && `/api/oppositions/${id}/study`;
  });
  /** Only adds a number to each topic, so the page does not wait for it. */
  private readonly cards = httpResource<CardSummary>(() => {
    const id = this.auth.oppositionId();
    return id && `/api/oppositions/${id}/cards`;
  });
  private readonly cardCounts = computed(
    () =>
      new Map(
        this.cards.hasValue() ? this.cards.value().topics.map(({ id, total }) => [id, total]) : [],
      ),
  );
  protected readonly shown = computed(() =>
    this.data.hasValue()
      ? this.data
          .value()
          .topics.filter(({ number, title, description }) =>
            matches(`${number} ${title} ${description ?? ''}`, this.search()),
          )
      : [],
  );

  protected right(topic: TopicProgress): number {
    return topic.correctCount + topic.consolidatedCount;
  }

  protected describe(topic: TopicProgress): string {
    const parts = topic.questionCount
      ? [`${this.right(topic)} de ${plural(topic.questionCount, 'acertada', 'acertadas')}`]
      : ['Sin preguntas todavía'];
    const cards = this.cardCounts().get(topic.id);
    if (cards) parts.push(plural(cards, 'tarjeta', 'tarjetas'));
    return parts.join(' · ');
  }
}
