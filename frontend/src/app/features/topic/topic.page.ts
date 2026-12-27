import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { plural } from '../../core/labels';
import type { ListedCard, TopicReading } from '../../core/models';
import { StudyService } from '../../core/study.service';
import { BankProgress } from '../../shared/bank-progress';
import { Icon } from '../../shared/icon';
import { Markdown } from '../../shared/markdown';
import { Empty, LoadError, Loading } from '../../shared/states';
import { CardItem } from '../cards/card-item';
import { splitSummary } from './further-reading';

@Component({
  selector: 'app-topic-page',
  imports: [BankProgress, CardItem, Empty, Icon, LoadError, Loading, Markdown, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      @if (data.hasValue()) {
        @let topic = data.value();
        <a
          routerLink="/temas"
          class="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-muted hover:bg-raised"
        >
          <app-icon name="back" class="!size-4" /> Temas
        </a>
        <p class="text-sm font-semibold text-muted">Tema {{ topic.number }}</p>
        <h1 class="page-title mt-1">{{ topic.title }}</h1>
        @if (topic.points.length > 0) {
          <ul class="mt-3 flex flex-wrap gap-1.5" aria-label="Contenido del tema">
            @for (point of topic.points; track point) {
              <li class="tag !whitespace-normal">{{ point }}</li>
            }
          </ul>
        }

        @if (sections().length > 1) {
          <nav aria-label="En este tema" class="mt-4 flex flex-wrap gap-2">
            @for (section of sections(); track section.id) {
              <button type="button" class="btn btn-secondary btn-small" (click)="jump(section.id)">
                {{ section.label }}
              </button>
            }
          </nav>
        }

        @if (summary().text) {
          <section
            id="resumen"
            tabindex="-1"
            class="mt-7 scroll-mt-[calc(1rem+env(safe-area-inset-top))] outline-none"
            aria-labelledby="summary-title"
          >
            <h2 id="summary-title" class="text-xl">Resumen</h2>
            <app-markdown class="card mt-3" [text]="summary().text" />
          </section>
        } @else if (topic.documents.length === 0) {
          <app-empty class="mt-7 block" title="Este tema todavía no tiene nada que leer">
            Puedes subir un PDF desde el banco de preguntas.
          </app-empty>
        }

        @if (topic.documents.length > 0) {
          <section class="mt-8" aria-labelledby="material-title">
            <h2 id="material-title" class="text-xl">Tu material</h2>
            <ul class="mt-3 space-y-2">
              @for (document of topic.documents; track document.id) {
                <li>
                  <a
                    class="card flex items-center gap-3 transition-colors hover:bg-raised"
                    [routerLink]="['/documentos', document.id]"
                  >
                    <app-icon name="sheet" class="text-brand-ink" />
                    <span class="min-w-0 flex-1">
                      <span class="block font-semibold break-words">{{ document.fileName }}</span>
                      <span class="block text-sm text-muted">{{ length(document) }}</span>
                    </span>
                    <app-icon name="next" class="text-muted" />
                  </a>
                </li>
              }
            </ul>
          </section>
        }

        @if (summary().links) {
          <section
            id="enlaces"
            tabindex="-1"
            class="mt-8 scroll-mt-[calc(1rem+env(safe-area-inset-top))] outline-none"
            aria-labelledby="links-title"
          >
            <h2 id="links-title" class="text-xl">Para ampliar</h2>
            <app-markdown class="card mt-3" [text]="summary().links" />
          </section>
        }

        @if (topicCards().length > 0) {
          <section
            id="tarjetas"
            tabindex="-1"
            class="mt-8 scroll-mt-[calc(1rem+env(safe-area-inset-top))] outline-none"
            aria-labelledby="cards-title"
          >
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h2 id="cards-title" class="text-xl">Tarjetas</h2>
              <a
                class="btn btn-primary btn-small"
                routerLink="/tarjetas/estudiar"
                [queryParams]="{ tema: topic.id, cuantas: 20, desde: 'tema' }"
              >
                Estudiarlas
              </a>
            </div>
            <ul class="mt-1 divide-y divide-line">
              @for (card of topicCards(); track card.id) {
                <li class="py-4">
                  <app-card-item [card]="card" (reportedChange)="cards.reload()" />
                </li>
              }
            </ul>
          </section>
        } @else if (cards.error()) {
          <app-load-error class="mt-8 block" [error]="cards.error()" (retry)="cards.reload()" />
        }

        @if (topic.progress.questionCount > 0) {
          <section
            id="test"
            tabindex="-1"
            class="mt-8 scroll-mt-[calc(1rem+env(safe-area-inset-top))] outline-none"
            aria-labelledby="test-title"
          >
            <h2 id="test-title" class="text-xl">Ponte a prueba</h2>
            <div class="card mt-3">
              <app-bank-progress [totals]="topic.progress" />
              <div class="mt-4 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  class="btn btn-primary"
                  [disabled]="study.starting()"
                  (click)="study.topicTest(topic.id)"
                >
                  {{ study.starting() ? 'Preparando…' : 'Hacer un test corto' }}
                </button>
                <a
                  class="btn btn-secondary"
                  routerLink="/practicar"
                  [queryParams]="{ tema: topic.id }"
                >
                  Elegir opciones
                </a>
              </div>
            </div>
          </section>
        }

        <nav aria-label="Otros temas" class="mt-7 grid grid-cols-2 gap-2.5">
          @if (topic.previous; as other) {
            <a class="card !p-3 hover:bg-raised" [routerLink]="['/temas', other.id]">
              <span class="block text-sm text-muted">Tema {{ other.number }}</span>
              <span class="block text-sm font-semibold break-words">{{ other.title }}</span>
            </a>
          }
          @if (topic.next; as other) {
            <a
              class="card col-start-2 !p-3 text-right hover:bg-raised"
              [routerLink]="['/temas', other.id]"
            >
              <span class="block text-sm text-muted">Tema {{ other.number }}</span>
              <span class="block text-sm font-semibold break-words">{{ other.title }}</span>
            </a>
          }
        </nav>
      } @else if (data.error()) {
        <app-load-error [error]="data.error()" (retry)="data.reload()" />
      } @else {
        <app-loading />
      }
    </div>
  `,
})
export class TopicPage {
  private readonly auth = inject(AuthService);
  protected readonly study = inject(StudyService);
  readonly id = input.required<string>();
  protected readonly data = httpResource<TopicReading>(() => `/api/topics/${this.id()}`);
  protected readonly cards = httpResource<ListedCard[]>(() => {
    const id = this.auth.oppositionId();
    return id && `/api/oppositions/${id}/cards/all`;
  });
  protected readonly topicCards = computed(() =>
    this.cards.hasValue() ? this.cards.value().filter(({ topicId }) => topicId === this.id()) : [],
  );
  protected readonly summary = computed(() =>
    splitSummary((this.data.hasValue() && this.data.value().summary) || ''),
  );
  /** What there is below, to go straight to it. */
  protected readonly sections = computed(() => {
    const cards = this.topicCards().length;
    return [
      { id: 'resumen', label: 'Resumen', isShown: !!this.summary().text },
      { id: 'enlaces', label: 'Enlaces', isShown: !!this.summary().links },
      { id: 'tarjetas', label: plural(cards, 'tarjeta', 'tarjetas'), isShown: cards > 0 },
      {
        id: 'test',
        label: 'Test',
        isShown: this.data.hasValue() && this.data.value().progress.questionCount > 0,
      },
    ].filter(({ isShown }) => isShown);
  });

  protected jump(id: string): void {
    const section = document.getElementById(id);
    section?.scrollIntoView();
    section?.focus({ preventScroll: true });
  }

  protected length({ pageCount, wordCount }: TopicReading['documents'][number]): string {
    return pageCount === null
      ? plural(wordCount, 'palabra', 'palabras')
      : plural(pageCount, 'página', 'páginas');
  }
}
