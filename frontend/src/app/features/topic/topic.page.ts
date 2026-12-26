import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { plural } from '../../core/labels';
import type { TopicReading } from '../../core/models';
import { StudyService } from '../../core/study.service';
import { BankProgress } from '../../shared/bank-progress';
import { Icon } from '../../shared/icon';
import { Markdown } from '../../shared/markdown';
import { Empty, LoadError, Loading } from '../../shared/states';

@Component({
  selector: 'app-topic-page',
  imports: [BankProgress, Empty, Icon, LoadError, Loading, Markdown, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      @if (data.hasValue()) {
        @let topic = data.value();
        <p class="text-sm font-semibold text-muted">Tema {{ topic.number }}</p>
        <h1 class="page-title mt-1">{{ topic.title }}</h1>
        @if (topic.points.length > 0) {
          <ul class="mt-3 flex flex-wrap gap-1.5" aria-label="Contenido del tema">
            @for (point of topic.points; track point) {
              <li class="tag !whitespace-normal">{{ point }}</li>
            }
          </ul>
        }

        @if (topic.progress.questionCount > 0) {
          <section class="card mt-5" aria-label="Tu progreso en el tema">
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
          </section>
        }

        @if (topic.documents.length > 0) {
          <section class="mt-7" aria-labelledby="material-title">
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

        @if (topic.summary) {
          <section class="mt-7" aria-labelledby="summary-title">
            <h2 id="summary-title" class="text-xl">Resumen</h2>
            <app-markdown class="card mt-3" [text]="topic.summary" />
          </section>
        } @else if (topic.documents.length === 0) {
          <app-empty class="mt-7 block" title="Este tema todavía no tiene nada que leer">
            Puedes subir un PDF desde el banco de preguntas.
          </app-empty>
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
  protected readonly study = inject(StudyService);
  readonly id = input.required<string>();
  protected readonly data = httpResource<TopicReading>(() => `/api/topics/${this.id()}`);

  protected length({ pageCount, wordCount }: TopicReading['documents'][number]): string {
    return pageCount === null
      ? plural(wordCount, 'palabra', 'palabras')
      : plural(pageCount, 'página', 'páginas');
  }
}
