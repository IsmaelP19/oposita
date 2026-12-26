import { httpResource } from '@angular/common/http';
import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { DocumentReading } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Markdown } from '../../shared/markdown';
import { Empty, LoadError, Loading } from '../../shared/states';

@Component({
  selector: 'app-reading-page',
  imports: [Empty, Icon, LoadError, Loading, Markdown, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      @if (data.hasValue()) {
        @let document = data.value();
        <a
          class="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-muted hover:bg-raised"
          [routerLink]="['/temas', document.topic.id]"
        >
          <app-icon name="back" class="!size-4" /> Tema {{ document.topic.number }}.
          {{ document.topic.title }}
        </a>
        <h1 class="mt-1 text-2xl break-words">{{ document.fileName }}</h1>
        @for (part of document.pages; track $index) {
          <section
            class="card mt-4 scroll-mt-4"
            [class.!border-brand]="part.page !== null && part.page === target()"
            [attr.data-page]="part.page"
            [attr.aria-label]="part.page === null ? 'Texto' : 'Página ' + part.page"
          >
            @if (part.page !== null) {
              <p class="mb-2 text-sm font-semibold text-muted">Página {{ part.page }}</p>
            }
            <app-markdown [text]="part.markdown" />
          </section>
        } @empty {
          <app-empty title="Este documento no tiene texto">Vuelve a subirlo.</app-empty>
        }
      } @else if (data.error()) {
        <app-load-error [error]="data.error()" (retry)="data.reload()" />
      } @else {
        <app-loading />
      }
    </div>
  `,
})
export class ReadingPage {
  readonly id = input.required<string>();
  /** Query parameter: page to open. */
  readonly pagina = input<string>();
  protected readonly data = httpResource<DocumentReading>(() => `/api/documents/${this.id()}`);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => {
      const page = this.target();
      if (page === null || !this.data.hasValue()) return;
      host.querySelector(`[data-page="${page}"]`)?.scrollIntoView();
    });
  }

  protected target(): number | null {
    return Number(this.pagina()) || null;
  }
}
