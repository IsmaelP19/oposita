import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import type { AccessConfig } from '../core/models';
import { Icon, type IconName } from '../shared/icon';
import { ThemeToggle } from '../shared/theme-toggle';
import { Logo } from './logo';

interface NavItem {
  path: string;
  label: string;
  icon: IconName;
}

const WIDE_ITEMS: NavItem[] = [
  { path: '/', label: 'Inicio', icon: 'home' },
  { path: '/temas', label: 'Temas', icon: 'book' },
  { path: '/practicar', label: 'Practicar', icon: 'practice' },
  { path: '/simulacro', label: 'Simulacro', icon: 'exam' },
  { path: '/repaso', label: 'Repaso', icon: 'review' },
  { path: '/tarjetas', label: 'Tarjetas', icon: 'cards' },
  { path: '/progreso', label: 'Progreso', icon: 'stats' },
];

/** On a narrow screen there is only room for five: these are in Practicar. */
const IN_PRACTICE = ['/simulacro', '/tarjetas'];
const NARROW_ITEMS = WIDE_ITEMS.filter(({ path }) => !IN_PRACTICE.includes(path));

@Component({
  selector: 'app-shell',
  imports: [Icon, Logo, RouterLink, RouterLinkActive, RouterOutlet, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      href="#contenido"
      class="btn btn-primary fixed top-2 left-2 z-50 -translate-y-20 focus:translate-y-0"
      (click)="$event.preventDefault(); main.focus()"
    >
      Saltar al contenido
    </a>

    <aside
      class="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-line bg-surface px-3 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] md:flex"
    >
      <div class="mb-6 flex items-center justify-between pl-2">
        <a routerLink="/" class="rounded-xl"><app-logo /></a>
        <app-theme-toggle />
      </div>
      <nav aria-label="Principal" class="flex-1 space-y-1">
        @for (item of wideItems; track item.path) {
          <a
            class="flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold text-muted transition-colors hover:bg-raised"
            [routerLink]="item.path"
            routerLinkActive="bg-brand-soft !text-brand-ink"
            ariaCurrentWhenActive="page"
            [routerLinkActiveOptions]="{ exact: item.path === '/' }"
          >
            <app-icon [name]="item.icon" /> {{ item.label }}
          </a>
        }
      </nav>
      <nav aria-label="Cuenta" class="space-y-1 border-t border-line pt-3">
        @for (item of accountItems(); track item.path) {
          <a
            class="flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold text-muted transition-colors hover:bg-raised"
            [routerLink]="item.path"
            routerLinkActive="bg-brand-soft !text-brand-ink"
            ariaCurrentWhenActive="page"
          >
            <app-icon [name]="item.icon" /> {{ item.label }}
          </a>
        }
      </nav>
    </aside>

    <header
      class="flex items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))] md:hidden"
    >
      <a routerLink="/" class="rounded-xl"><app-logo /></a>
      <div class="flex items-center">
        <app-theme-toggle />
        <a routerLink="/guia" class="btn-icon" aria-label="Guía rápida">
          <app-icon name="help" class="size-6" />
        </a>
        <a routerLink="/ajustes" class="btn-icon" aria-label="Ajustes">
          <app-icon name="settings" class="size-6" />
        </a>
      </div>
    </header>

    <main
      #main
      id="contenido"
      tabindex="-1"
      class="pb-[calc(5rem+env(safe-area-inset-bottom))] md:ml-60 md:pt-[env(safe-area-inset-top)] md:pb-0"
    >
      @if (access.hasValue() && access.value().fixedUser === 'test') {
        <p
          role="status"
          class="bg-warn-soft px-4 py-2 text-center text-sm font-semibold text-warn-ink"
        >
          Usuario de pruebas: tu progreso no cambia
        </p>
      }
      <router-outlet />
    </main>

    <nav
      aria-label="Principal"
      class="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      @for (item of narrowItems; track item.path) {
        <a
          class="group flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-muted"
          [routerLink]="item.path"
          routerLinkActive="active !text-brand-ink"
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: item.path === '/' }"
        >
          <span
            class="inline-flex h-7 w-12 items-center justify-center rounded-full transition-colors group-[.active]:bg-brand-soft"
          >
            <app-icon [name]="item.icon" />
          </span>
          {{ item.label }}
        </a>
      }
    </nav>
  `,
})
export class Shell {
  private readonly auth = inject(AuthService);
  protected readonly access = httpResource<AccessConfig>(() => '/api/auth/config');
  protected readonly narrowItems = NARROW_ITEMS;
  protected readonly wideItems = WIDE_ITEMS;
  protected readonly accountItems = computed<NavItem[]>(() => [
    ...(this.auth.isAdmin()
      ? [{ path: '/admin', label: 'Banco de preguntas', icon: 'admin' } as const]
      : []),
    { path: '/guia', label: 'Guía rápida', icon: 'help' },
    { path: '/ajustes', label: 'Ajustes', icon: 'settings' },
  ]);
}
