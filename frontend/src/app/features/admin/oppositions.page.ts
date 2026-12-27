import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { plural } from '../../core/labels';
import type { AdminOpposition } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Empty, LoadError, Loading } from '../../shared/states';

@Component({
  selector: 'app-oppositions-page',
  imports: [Empty, Icon, LoadError, Loading, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h1 class="page-title">Banco de preguntas</h1>
        <a routerLink="oposiciones/nueva" class="btn btn-secondary">
          <app-icon name="plus" /> Nueva oposición
        </a>
      </div>
      @if (oppositions.hasValue()) {
        <ul class="mt-5 grid grid-cols-1 gap-3">
          @for (item of oppositions.value(); track item.id) {
            <li>
              <a
                [routerLink]="['oposiciones', item.id]"
                class="card flex items-center gap-3 transition-colors hover:bg-raised"
              >
                <span class="min-w-0 flex-1">
                  <span class="block text-sm text-muted"
                    >{{ item.organization }} · {{ item.year }}</span
                  >
                  <span class="block text-lg font-semibold">{{ item.name }}</span>
                  <span class="mt-1 flex flex-wrap gap-1.5">
                    <span class="tag">{{ topics(item) }}</span>
                    <span class="tag">{{ questions(item) }}</span>
                    @if (item.reportedCount + item.reportedCards > 0) {
                      <span class="tag tag-warn">{{ reports(item) }}</span>
                    }
                    @if (!item.isPublished) {
                      <span class="tag tag-warn">Oculta</span>
                    }
                  </span>
                </span>
                <app-icon name="next" class="text-muted" />
              </a>
            </li>
          } @empty {
            <li>
              <app-empty title="No hay ninguna oposición">
                Crea la primera para añadir sus temas y preguntas.
              </app-empty>
            </li>
          }
        </ul>
      } @else if (oppositions.error()) {
        <app-load-error
          class="mt-5 block"
          [error]="oppositions.error()"
          (retry)="oppositions.reload()"
        />
      } @else {
        <app-loading class="mt-5 block" />
      }
    </div>
  `,
})
export class OppositionsPage {
  protected readonly oppositions = httpResource<AdminOpposition[]>(() => '/api/admin/oppositions');

  protected topics(item: AdminOpposition): string {
    return plural(item.topicCount, 'tema', 'temas');
  }

  protected reports(item: AdminOpposition): string {
    return plural(item.reportedCount + item.reportedCards, 'aviso', 'avisos');
  }

  protected questions(item: AdminOpposition): string {
    return plural(item.questionCount, 'pregunta', 'preguntas');
  }
}
