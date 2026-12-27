import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { Router } from '@angular/router';
import type { FoundCopy } from '../../../backend/src/local/backup';
import { AuthService } from '../app/core/auth.service';
import { Logo } from '../app/layout/logo';
import { Loading } from '../app/shared/states';
import { BackupService, message, wasCancelled } from './backup.service';
import { CopyList } from './copy-list';

/** The first launch: the app comes without questions. */
@Component({
  selector: 'app-start-page',
  imports: [CopyList, Loading, Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main
      class="mx-auto max-w-md px-5 pt-[calc(2rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]"
    >
      <app-logo class="mb-8" />
      <h1 class="text-3xl">Trae tus preguntas</h1>

      @if (backup.folderName() === undefined) {
        <app-loading class="mt-6 block" />
      } @else {
        @if (backup.folderName(); as name) {
          <p class="mt-2 text-muted">
            Carpeta elegida: <strong class="text-ink">{{ name }}</strong>
          </p>
        } @else {
          <p class="mt-2 text-muted">
            Elige la carpeta «Oposita iPhone» de iCloud Drive. De ahí salen las preguntas y ahí se
            guardarán tus copias.
          </p>
        }

        @if (searching()) {
          <p role="status" class="mt-6 font-semibold">Buscando copias en iCloud…</p>
        } @else if (backup.folderName()) {
          @if (copies().length > 0) {
            <h2 class="mt-7 text-xl">Elige con qué copia empiezas</h2>
            @if (copies().length > 1) {
              <p class="mt-1 text-muted">
                Se usará su progreso. Si ya estudiabas en este {{ backup.deviceName() }}, elige la
                suya.
              </p>
            }
          } @else {
            <h2 class="mt-7 text-xl">Aquí no hay ninguna copia</h2>
            <p class="mt-1 text-muted">
              Con Oposita abierto en el Mac, la copia aparece en «Oposita iPhone» en menos de una
              hora. Si no quieres esperar, descárgala en Ajustes y guárdala en esa carpeta con el
              nombre oposita-mac.json.
            </p>
          }
          <app-copy-list
            class="mt-4"
            [copies]="copies()"
            [problems]="problems()"
            [recommend]="true"
            [disabled]="busy()"
            (chosen)="use($event)"
          />
        }

        @if (failure() ?? backup.failure(); as text) {
          <p role="alert" class="notice mt-4 bg-bad-soft text-bad-ink">{{ text }}</p>
        }

        <div class="mt-6 grid grid-cols-1 gap-2.5">
          @if (backup.folderName()) {
            <button
              type="button"
              class="btn btn-secondary"
              [disabled]="searching() || busy()"
              (click)="search()"
            >
              Buscar otra vez
            </button>
          }
          <button
            type="button"
            class="btn"
            [class]="backup.folderName() ? 'btn-quiet' : 'btn-primary'"
            [disabled]="searching() || busy() || picking()"
            (click)="pick()"
          >
            {{
              picking()
                ? 'Abriendo…'
                : backup.folderName()
                  ? 'Elegir otra carpeta'
                  : 'Elegir carpeta'
            }}
          </button>
        </div>
      }
    </main>
  `,
})
export class StartPage {
  protected readonly backup = inject(BackupService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly copies = signal<FoundCopy[]>([]);
  protected readonly problems = signal<string[]>([]);
  protected readonly searching = signal(false);
  /** iOS takes some seconds to show its picker. */
  protected readonly picking = signal(false);
  protected readonly busy = signal(false);
  protected readonly failure = signal<string | null>(null);

  constructor() {
    // The folder may already be chosen, as after updating the app.
    effect(() => {
      if (this.backup.folderName()) untracked(() => void this.search());
    });
  }

  protected async pick(): Promise<void> {
    this.failure.set(null);
    this.picking.set(true);
    try {
      const before = this.backup.folderName();
      await this.backup.pickFolder();
      // With another name, the effect searches.
      if (this.backup.folderName() === before) await this.search();
    } catch (error) {
      if (!wasCancelled(error)) this.failure.set(message(error));
    } finally {
      this.picking.set(false);
    }
  }

  protected async search(): Promise<void> {
    if (this.searching()) return;
    this.searching.set(true);
    this.failure.set(null);
    try {
      const { copies, problems } = await this.backup.find();
      this.copies.set(copies);
      this.problems.set(problems);
    } finally {
      this.searching.set(false);
    }
  }

  protected async use(copy: FoundCopy): Promise<void> {
    this.busy.set(true);
    this.failure.set(null);
    try {
      await this.backup.restore(copy);
      this.auth.clear();
      await this.router.navigateByUrl('/', { replaceUrl: true });
    } catch (error) {
      this.failure.set(message(error));
    } finally {
      this.busy.set(false);
    }
  }
}
