import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { toApiError } from '../../core/errors';
import { ToastService } from '../../core/toast.service';
import { ConfirmDialog } from '../../shared/confirm-dialog';

/** What is shown of a file before restoring it. The API checks the rest. */
interface CopySummary {
  exportedAt: string;
  questions: number;
  tests: number;
}

function summarize(file: unknown): CopySummary | null {
  const { format, exportedAt, bank, progress } = (file ?? {}) as Record<string, unknown>;
  if (format !== 'oposita-copia' || typeof exportedAt !== 'string') return null;
  if (Number.isNaN(Date.parse(exportedAt))) return null;
  if (!Array.isArray(bank) || !Array.isArray(progress)) return null;
  const count = (items: Record<string, unknown[] | undefined>[], key: string) =>
    items.reduce((sum, item) => sum + (item?.[key]?.length ?? 0), 0);
  return { exportedAt, questions: count(bank, 'questions'), tests: count(progress, 'sessions') };
}

/** Saves the bank and the progress in a file, and brings them back. */
@Component({
  selector: 'app-copy-section',
  imports: [ConfirmDialog, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="copy-title">
      <h2 id="copy-title" class="text-xl">Copia de tus datos</h2>
      <p class="mt-1.5 text-muted">
        Un archivo con las preguntas y tu progreso, para guardarlo o llevarlo a otro dispositivo. No
        incluye el material que hayas subido a los temas.
      </p>
      <div class="mt-3 grid grid-cols-1 gap-2.5 sm:flex">
        <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="download()">
          Descargar copia
        </button>
        <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="file.click()">
          {{ busy() ? 'Un momento…' : 'Restaurar una copia' }}
        </button>
        <input
          #file
          type="file"
          class="hidden"
          accept=".json,application/json"
          aria-label="Archivo de la copia"
          (change)="pick(file)"
        />
      </div>

      <h2 class="mt-8 text-xl">Combinar con el iPhone y el iPad</h2>
      <p class="mt-1.5 text-muted">
        Suma los tests y las tarjetas que hayas hecho en ellos a los de aquí, sin sustituir nada. Se
        hace solo si tienes instalada la tarea de las copias diarias. Para hacerlo ahora, elige
        «oposita-iphone.json» o «oposita-ipad.json» en la carpeta «Oposita iPhone» de iCloud Drive.
      </p>
      <button
        type="button"
        class="btn btn-secondary mt-3 w-full sm:w-auto"
        [disabled]="busy()"
        (click)="other.click()"
      >
        {{ busy() ? 'Un momento…' : 'Combinar una copia' }}
      </button>
      <input
        #other
        type="file"
        class="hidden"
        accept=".json,application/json"
        aria-label="Archivo del iPhone o del iPad"
        (change)="merge(other)"
      />
    </section>

    <app-confirm-dialog
      #confirm
      heading="¿Restaurar esta copia?"
      confirmLabel="Restaurar"
      [danger]="true"
    >
      @if (chosen(); as copy) {
        Es del {{ copy.exportedAt | date: "d 'de' MMMM 'de' y, H:mm" }}, con
        {{ copy.questions }} preguntas y {{ copy.tests }} {{ copy.tests === 1 ? 'test' : 'tests' }}.
        Sustituirá tu progreso actual. Las preguntas que falten se añadirán y las que tengas de más
        se conservarán. Antes se descargará una copia de lo que tienes ahora.
      }
    </app-confirm-dialog>
  `,
})
export class CopySection {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly confirm = viewChild.required<ConfirmDialog>('confirm');

  readonly restored = output<void>();
  protected readonly busy = signal(false);
  protected readonly chosen = signal<CopySummary | null>(null);

  protected download(): Promise<void> {
    return this.run(() => this.save('oposita-copia'));
  }

  protected async pick(input: HTMLInputElement): Promise<void> {
    const copy = await this.read(input);
    if (!copy || !(await this.confirm().ask())) return;
    await this.run(async () => {
      // If this fails, nothing is restored.
      await this.save('oposita-antes-de-restaurar');
      await firstValueFrom(this.http.post('/api/copy', copy));
      this.toast.info('Copia restaurada.');
      this.restored.emit();
    });
  }

  protected async merge(input: HTMLInputElement): Promise<void> {
    const copy = await this.read(input);
    if (!copy) return;
    await this.run(async () => {
      await this.save('oposita-antes-de-combinar');
      const { changed, tests } = await firstValueFrom(
        this.http.post<{ changed: boolean; tests: number }>('/api/copy/merge', copy),
      );
      const news = tests === 1 ? '1 test nuevo' : `${tests} tests nuevos`;
      this.toast.info(changed ? `Copia combinada: ${news}.` : 'Ya tenías todo lo de esa copia.');
      if (changed) this.restored.emit();
    });
  }

  /** Null, and says so, if it is not a copy. */
  private async read(input: HTMLInputElement): Promise<unknown> {
    const text = await input.files?.[0]?.text();
    // So that the same file can be chosen again.
    input.value = '';
    if (text === undefined) return null;
    let copy: unknown;
    try {
      copy = JSON.parse(text);
    } catch {
      copy = null;
    }
    this.chosen.set(summarize(copy));
    if (!this.chosen()) {
      this.toast.error('Este archivo no es una copia de Oposita.');
      return null;
    }
    return copy;
  }

  private async save(name: string): Promise<void> {
    const copy = await firstValueFrom(this.http.get('/api/copy', { responseType: 'text' }));
    const url = URL.createObjectURL(new Blob([copy], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    // Local time, without the characters that file names do not admit.
    const now = new Date().toLocaleString('sv').replace(' ', '-').replaceAll(':', '');
    link.download = `${name}-${now}.json`;
    link.click();
    // Safari needs the address for a while after the click.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  private async run(work: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await work();
    } catch (error) {
      this.toast.error(toApiError(error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
