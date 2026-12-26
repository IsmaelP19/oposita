import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { TopicCoverage } from '../../core/models';
import { Empty, LoadError, Loading } from '../../shared/states';
import { OppositionStore } from './opposition.store';

@Component({
  selector: 'app-coverage-page',
  imports: [Empty, LoadError, Loading, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="text-xl">Cobertura del temario</h2>
    <p class="mt-1 max-w-prose text-sm text-muted">
      Preguntas activas de cada tema y epígrafes sin ninguna. Una pregunta cuenta para un epígrafe
      si lleva su nombre como etiqueta. «Por comprobar» indica que el tema tiene preguntas sin esa
      etiqueta, y alguna puede tratarlo.
    </p>

    @if (coverage.hasValue()) {
      @if (rows().length) {
        <div class="mt-4 overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead>
              <tr class="border-b border-line text-muted">
                <th scope="col" class="py-2 pr-3 font-semibold">Tema</th>
                <th scope="col" class="px-2 py-2 text-right font-semibold">Teóricas</th>
                <th scope="col" class="px-2 py-2 text-right font-semibold">Prácticas</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line">
              @for (row of rows(); track row.id) {
                <tr class="align-top">
                  <th scope="row" class="py-3 pr-3 font-normal">
                    <a
                      class="text-base font-semibold hover:underline"
                      routerLink="../preguntas"
                      [queryParams]="{ tema: row.id }"
                      >{{ row.number }}. {{ row.title }}</a
                    >
                    @if (row.missing.length) {
                      <p class="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span class="text-muted">{{
                          row.unclassified ? 'Por comprobar:' : 'Sin preguntas:'
                        }}</span>
                        @for (name of row.missing; track name) {
                          <span
                            class="tag !whitespace-normal"
                            [class.tag-warn]="!row.unclassified"
                            >{{ name }}</span
                          >
                        }
                      </p>
                    } @else if (row.points.length) {
                      <p class="mt-1 text-good-ink">Todos los epígrafes tienen preguntas</p>
                    }
                  </th>
                  <td class="px-2 py-3 text-right text-base tabular-nums">{{ row.theoretical }}</td>
                  <td class="px-2 py-3 text-right text-base tabular-nums">{{ row.practical }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <app-empty title="Todavía no hay temas">
          Añádelos para ver qué partes del temario tienen preguntas.
        </app-empty>
      }
    } @else if (coverage.error()) {
      <app-load-error class="mt-4 block" [error]="coverage.error()" (retry)="coverage.reload()" />
    } @else {
      <app-loading class="mt-4 block" />
    }
  `,
})
export class CoveragePage {
  private readonly store = inject(OppositionStore);

  protected readonly coverage = httpResource<TopicCoverage[]>(() => {
    const id = this.store.id();
    return id && `/api/admin/oppositions/${id}/coverage`;
  });
  protected readonly rows = computed(() =>
    (this.coverage.value() ?? []).map((topic) => ({
      ...topic,
      missing: topic.points.filter((p) => p.questionCount === 0).map((p) => p.name),
    })),
  );
}
