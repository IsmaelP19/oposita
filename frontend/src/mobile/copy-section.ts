import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { FoundCopy } from '../../../backend/src/local/backup';
import { ToastService } from '../app/core/toast.service';
import { ConfirmDialog } from '../app/shared/confirm-dialog';
import { BackupService, describeMerge, message, wasCancelled } from './backup.service';
import { CopyList } from './copy-list';

type Task = 'pick' | 'copy' | 'search' | 'restore' | 'merge';

/** Takes the place of the section of the web: here the copies go to iCloud Drive. */
@Component({
  selector: 'app-copy-section',
  imports: [ConfirmDialog, CopyList, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="merge-title">
      <h2 id="merge-title" class="text-xl">Combinar tus dispositivos</h2>
      <p class="mt-1.5 text-muted">
        Al abrir la aplicación se suman los tests y las tarjetas que hayas hecho en el Mac y en el
        {{ backup.siblingName() }}, y se trae el banco del Mac. Un test a medias sigue donde lo
        empezaste.
      </p>
      @if (backup.mergeFailure(); as text) {
        <p role="alert" class="notice mt-3 bg-warn-soft text-warn-ink">
          No se ha podido combinar todo. {{ text }}
        </p>
      }
      <button
        type="button"
        class="btn btn-secondary mt-3 w-full"
        [disabled]="task() !== null || !backup.folderName()"
        (click)="merge()"
      >
        {{ task() === 'merge' ? 'Combinando…' : 'Combinar ahora' }}
      </button>
    </section>

    <section class="mt-8" aria-labelledby="copy-title">
      <h2 id="copy-title" class="text-xl">Copia en iCloud</h2>
      @if (backup.folderName(); as name) {
        <p class="mt-1.5 text-muted">
          Se guarda sola en «{{ name }}» al terminar cada test o serie de tarjetas y al salir de la
          aplicación.
        </p>
        <p class="mt-2 font-semibold" role="status">
          @if (backup.copiedAt(); as at) {
            Última copia: {{ at | date: "d 'de' MMMM, H:mm" }}
          } @else {
            Todavía no hay ninguna copia
          }
          @if (backup.pending()) {
            <span class="block text-sm font-normal text-muted">Hay cambios sin copiar.</span>
          }
        </p>
      } @else {
        <p class="notice mt-3 bg-warn-soft text-warn-ink">
          No se están guardando copias. Elige la carpeta «Oposita iPhone» de iCloud Drive.
        </p>
      }
      @if (backup.failure(); as text) {
        <p role="alert" class="notice mt-3 bg-bad-soft text-bad-ink">{{ text }}</p>
      }
      <div class="mt-3 grid grid-cols-1 gap-2.5">
        @if (backup.folderName()) {
          <button
            type="button"
            class="btn btn-secondary"
            [disabled]="task() !== null"
            (click)="copy()"
          >
            {{ task() === 'copy' ? 'Copiando…' : 'Copiar ahora' }}
          </button>
          <button
            type="button"
            class="btn btn-secondary"
            [disabled]="task() !== null"
            (click)="search()"
          >
            {{ task() === 'search' ? 'Buscando…' : 'Restaurar una copia' }}
          </button>
        }
        @if (found(); as result) {
          @if (result.copies.length === 0) {
            <p class="text-muted">No hay ninguna copia en la carpeta.</p>
          }
          <app-copy-list
            [copies]="result.copies"
            [problems]="result.problems"
            [disabled]="task() !== null"
            (chosen)="restore($event)"
          />
        }
        <button
          type="button"
          class="btn"
          [class]="backup.folderName() ? 'btn-quiet' : 'btn-primary'"
          [disabled]="task() !== null"
          (click)="pick()"
        >
          {{
            task() === 'pick'
              ? 'Abriendo…'
              : backup.folderName()
                ? 'Cambiar de carpeta'
                : 'Elegir carpeta'
          }}
        </button>
      </div>
    </section>

    <app-confirm-dialog
      #confirm
      heading="¿Restaurar esta copia?"
      confirmLabel="Restaurar"
      [danger]="true"
    >
      @if (chosen(); as copy) {
        Es del {{ copy.exportedAt | date: "d 'de' MMMM 'de' y, H:mm" }}. Sustituirá las preguntas y
        el progreso de este {{ backup.deviceName() }}. Lo que tienes ahora se guardará como «copia
        anterior». Al combinar volverán los tests que sigan teniendo tus otros dispositivos.
      }
    </app-confirm-dialog>
  `,
})
export class CopySection {
  protected readonly backup = inject(BackupService);
  private readonly toast = inject(ToastService);
  private readonly confirm = viewChild.required<ConfirmDialog>('confirm');

  readonly restored = output<void>();
  protected readonly task = signal<Task | null>(null);
  protected readonly found = signal<{ copies: FoundCopy[]; problems: string[] } | null>(null);
  protected readonly chosen = signal<FoundCopy | null>(null);

  protected copy(): Promise<void> {
    return this.run('copy', async () => {
      await this.backup.copy();
      this.toast.info('Copia guardada en iCloud.');
    });
  }

  protected search(): Promise<void> {
    return this.run('search', async () => this.found.set(await this.backup.find()));
  }

  protected async restore(copy: FoundCopy): Promise<void> {
    this.chosen.set(copy);
    if (!(await this.confirm().ask())) return;
    await this.run('restore', async () => {
      await this.backup.restore(copy);
      this.found.set(null);
      this.toast.info('Copia restaurada.');
      this.restored.emit();
    });
  }

  protected merge(): Promise<void> {
    return this.run('merge', async () => {
      this.toast.info(describeMerge(await this.backup.merge()));
      this.restored.emit();
    });
  }

  protected pick(): Promise<void> {
    return this.run('pick', async () => {
      await this.backup.pickFolder();
      this.found.set(null);
      this.toast.info('Carpeta elegida.');
    });
  }

  private async run(task: Task, work: () => Promise<void>): Promise<void> {
    this.task.set(task);
    try {
      await work();
    } catch (error) {
      if (!wasCancelled(error)) this.toast.error(message(error));
    } finally {
      this.task.set(null);
    }
  }
}
