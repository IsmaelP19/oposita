import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Icon } from '../../shared/icon';
import { LoadError, Loading } from '../../shared/states';
import { OppositionStore } from './opposition.store';

@Component({
  selector: 'app-opposition-layout',
  imports: [Icon, LoadError, Loading, RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-wide">
      <a
        routerLink="/admin"
        class="-ml-2 inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-muted hover:bg-raised"
      >
        <app-icon name="back" class="!size-4" /> Oposiciones
      </a>
      @if (store.opposition(); as opposition) {
        <h1 class="page-title mt-1">{{ opposition.name }}</h1>
        <p class="mt-1 text-muted">{{ opposition.organization }} · {{ opposition.year }}</p>
        <nav class="tabs mt-5" aria-label="Secciones de la oposición">
          @for (tab of tabs; track tab.path) {
            <a
              class="tab"
              [routerLink]="tab.path"
              routerLinkActive="tab-active"
              ariaCurrentWhenActive="page"
            >
              {{ tab.label }}
            </a>
          }
        </nav>
        <div class="mt-5"><router-outlet /></div>
      } @else if (store.resource.error()) {
        <app-load-error
          class="mt-4 block"
          [error]="store.resource.error()"
          (retry)="store.resource.reload()"
        />
      } @else {
        <app-loading class="mt-4 block" />
      }
    </div>
  `,
})
export class OppositionLayout {
  protected readonly store = inject(OppositionStore);
  /** Route parameter. */
  readonly id = input.required<string>();

  protected readonly tabs = [
    { path: 'preguntas', label: 'Preguntas' },
    { path: 'importar', label: 'Importar' },
    { path: 'tarjetas', label: 'Tarjetas' },
    { path: 'temas', label: 'Temas' },
    { path: 'cobertura', label: 'Cobertura' },
    { path: 'simulacros', label: 'Simulacros' },
    { path: 'datos', label: 'Datos' },
  ];

  constructor() {
    effect(() => this.store.id.set(this.id()));
  }
}
