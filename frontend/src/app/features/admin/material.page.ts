import { HttpClient, httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { toApiError } from '../../core/errors';
import { plural } from '../../core/labels';
import type { TopicDocument, TopicMaterial } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Icon } from '../../shared/icon';
import { ProgressBar } from '../../shared/progress-bar';
import { Empty, LoadError, Loading } from '../../shared/states';
import { generationLabel } from './generation-label';
import { OppositionStore } from './opposition.store';

/** Same limit as MAX_UPLOAD_BYTES in the API. */
const MAX_FILE_BYTES = 30 * 1024 * 1024;
const REFRESH_MS = 4000;

@Component({
  selector: 'app-material-page',
  imports: [ConfirmDialog, Empty, FormsModule, Icon, LoadError, Loading, ProgressBar, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      routerLink=".."
      class="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-muted hover:bg-raised"
    >
      <app-icon name="back" class="!size-4" /> Temas
    </a>
    @if (material.hasValue()) {
      @let data = material.value();
      <h2 class="mt-1 text-xl">{{ data.topic.number }}. {{ data.topic.title }}</h2>
      <p class="mt-1.5 text-muted">
        Sube tus apuntes, revisa el texto y genera preguntas a partir de él.
      </p>

      <label
        class="mt-4 flex min-h-32 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-control p-5 text-center transition-colors focus-within:border-brand hover:bg-raised"
        [class.bg-brand-soft]="dragging()"
        (dragover)="$event.preventDefault(); dragging.set(true)"
        (dragleave)="dragging.set(false)"
        (drop)="drop($event)"
      >
        <app-icon name="upload" class="size-6 text-brand-ink" />
        <span class="max-w-full font-semibold break-words">
          {{ file()?.name ?? 'Elige un archivo' }}
        </span>
        <span class="text-sm text-muted">
          {{
            file() ? 'Toca para elegir otro' : 'PDF, Word (.docx), Markdown o texto, hasta 30 MB'
          }}
        </span>
        <input
          type="file"
          class="sr-only"
          accept=".pdf,.docx,.md,.markdown,.txt"
          (change)="pick($any($event.target))"
        />
      </label>
      @if (file()) {
        <form #f="ngForm" class="mt-3" (ngSubmit)="f.valid && upload()">
          @if (isPdf()) {
            <fieldset>
              <legend class="label">Páginas de este tema</legend>
              <div class="flex items-center gap-2">
                <input
                  name="from"
                  type="number"
                  class="field !w-24"
                  min="1"
                  placeholder="Primera"
                  aria-label="Primera página"
                  [(ngModel)]="from"
                />
                <span>a</span>
                <input
                  name="to"
                  type="number"
                  class="field !w-24"
                  min="1"
                  placeholder="Última"
                  aria-label="Última página"
                  [(ngModel)]="to"
                />
              </div>
              <p class="hint">
                Déjalo vacío para usar el PDF entero. Si trae varios temas, indica las páginas de
                este: son las que marca el lector de PDF, no las impresas.
              </p>
            </fieldset>
          }
          <button
            type="submit"
            class="btn btn-primary mt-3 w-full sm:w-auto"
            [disabled]="uploading() || f.invalid"
          >
            {{ uploading() ? 'Convirtiendo…' : 'Subir y convertir' }}
          </button>
        </form>
      }
      @if (uploadError()) {
        <p role="alert" class="notice mt-3 bg-bad-soft text-bad-ink">{{ uploadError() }}</p>
      }

      @if (data.documents.length > 0) {
        @if (!data.generator.online) {
          <div class="notice mt-5 bg-warn-soft text-warn-ink">
            <p class="font-semibold">El generador está apagado</p>
            <p>
              Puedes pedir preguntas ya: se escribirán cuando lo enciendas. Para encenderlo, ejecuta
              esto en la carpeta del proyecto:
            </p>
            <code class="mt-1.5 block overflow-x-auto font-mono text-sm" tabindex="0"
              >npm start --prefix generator</code
            >
          </div>
        } @else if (data.generator.notice) {
          <p class="notice mt-5 bg-warn-soft text-warn-ink">{{ data.generator.notice }}</p>
        }
      }

      <ul class="mt-4 divide-y divide-line">
        @for (document of data.documents; track document.id) {
          <li class="py-4">
            <div class="flex items-start gap-1">
              <div class="min-w-0 flex-1">
                <h3 class="text-base font-semibold break-words">{{ document.fileName }}</h3>
                <p class="mt-0.5 text-sm text-muted">{{ size(document) }}</p>
              </div>
              <button
                type="button"
                class="btn-icon"
                [attr.aria-label]="'Eliminar ' + document.fileName"
                (click)="remove(document)"
              >
                <app-icon name="trash" />
              </button>
            </div>
            @if (document.emptyPages.length > 0) {
              <p class="notice mt-2 bg-warn-soft text-warn-ink">{{ emptyPages(document) }}</p>
            }
            <p class="flex flex-wrap gap-x-5 text-sm font-semibold text-brand-ink">
              <a class="inline-flex min-h-11 items-center" [routerLink]="['textos', document.id]">
                Revisar el texto
              </a>
              @if (document.questionCount > 0) {
                <a
                  class="inline-flex min-h-11 items-center"
                  routerLink="../../preguntas"
                  [queryParams]="{ documento: document.id }"
                >
                  Ver {{ questions(document.questionCount) }}
                </a>
              }
            </p>

            @if (document.generation; as generation) {
              @if (generation.active) {
                <div class="mt-1" aria-live="polite">
                  <p class="mb-1.5 text-sm">
                    {{ progress(document, data.generator.online) }}
                  </p>
                  <app-progress-bar
                    [value]="generation.finished"
                    [max]="generation.jobs"
                    label="Partes terminadas"
                  />
                  <button
                    type="button"
                    class="btn btn-quiet btn-small mt-1 -ml-3"
                    (click)="act(generation.batchId, 'cancel')"
                  >
                    Cancelar lo que falta
                  </button>
                </div>
              } @else {
                <p class="mt-1 text-sm">{{ label(generation) }}</p>
                @if (generation.error) {
                  <p class="mt-1 text-sm text-bad-ink">{{ generation.error }}</p>
                }
                @if (generation.failed > 0) {
                  <button
                    type="button"
                    class="btn btn-quiet btn-small mt-1 -ml-3"
                    (click)="act(generation.batchId, 'retry')"
                  >
                    Reintentar lo que ha fallado
                  </button>
                }
              }
            }
            @if (!document.generation?.active) {
              <div class="mt-3 flex items-end gap-2">
                <div>
                  <label class="label" [attr.for]="'count-' + document.id">Preguntas</label>
                  <input
                    #count
                    type="number"
                    class="field !w-24"
                    min="1"
                    max="100"
                    [id]="'count-' + document.id"
                    [value]="suggested(document)"
                  />
                </div>
                <button
                  type="button"
                  class="btn btn-primary"
                  [disabled]="requesting()"
                  (click)="generate(document, count)"
                >
                  {{ document.questionCount > 0 ? 'Generar más' : 'Generar' }}
                </button>
              </div>
            }
          </li>
        } @empty {
          <li>
            <app-empty title="Este tema no tiene material">
              Sube el primer archivo para generar preguntas.
            </app-empty>
          </li>
        }
      </ul>
    } @else if (material.error()) {
      <app-load-error class="mt-4 block" [error]="material.error()" (retry)="material.reload()" />
    } @else {
      <app-loading class="mt-4 block" />
    }

    <app-confirm-dialog
      #confirm
      heading="¿Eliminar el archivo?"
      confirmLabel="Eliminar"
      [danger]="true"
    >
      Se eliminará el texto de «{{ removing() }}». Las preguntas que ya tienes se conservan.
    </app-confirm-dialog>
  `,
})
export class MaterialPage {
  private readonly store = inject(OppositionStore);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly confirm = viewChild.required<ConfirmDialog>('confirm');

  /** Route parameter. */
  readonly topicId = input.required<string>();
  protected readonly material = httpResource<TopicMaterial>(
    () => `/api/admin/topics/${this.topicId()}/documents`,
  );

  protected readonly file = signal<File | null>(null);
  protected readonly isPdf = computed(() => /\.pdf$/i.test(this.file()?.name ?? ''));
  protected readonly from = signal<number | null>(null);
  protected readonly to = signal<number | null>(null);
  protected readonly dragging = signal(false);
  protected readonly uploading = signal(false);
  protected readonly uploadError = signal('');
  protected readonly requesting = signal(false);
  protected readonly removing = signal('');
  protected readonly label = generationLabel;

  constructor() {
    // The generator works on its own, so the page has to ask how it is going.
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') this.material.reload();
    }, REFRESH_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected pick(input: HTMLInputElement): void {
    const file = input.files?.[0];
    // Allows choosing the same file again.
    input.value = '';
    if (file) this.choose(file);
  }

  protected drop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files[0];
    if (file) this.choose(file);
  }

  private choose(file: File): void {
    const tooLarge = file.size > MAX_FILE_BYTES;
    this.uploadError.set(tooLarge ? 'El archivo supera los 30 MB.' : '');
    this.file.set(tooLarge ? null : file);
    this.from.set(null);
    this.to.set(null);
  }

  protected async upload(): Promise<void> {
    const file = this.file();
    if (!file || this.uploading()) return;
    const from = this.isPdf() ? this.from() : null;
    const to = this.isPdf() ? this.to() : null;
    this.uploading.set(true);
    this.uploadError.set('');
    try {
      await firstValueFrom(
        this.http.post(`/api/admin/topics/${this.topicId()}/documents`, file, {
          headers: { 'Content-Type': 'application/octet-stream' },
          params: { fileName: file.name, ...(from && { from }), ...(to && { to }) },
        }),
      );
      this.file.set(null);
      this.material.reload();
      this.store.resource.reload();
      this.toast.info('Archivo convertido. Revisa el texto antes de generar preguntas.');
    } catch (error) {
      this.uploadError.set(toApiError(error).message);
    } finally {
      this.uploading.set(false);
    }
  }

  protected async generate(document: TopicDocument, field: HTMLInputElement): Promise<void> {
    if (!field.reportValidity() || !field.value) return;
    this.requesting.set(true);
    try {
      await firstValueFrom(
        this.http.post(`/api/admin/documents/${document.id}/generations`, {
          count: Number(field.value),
        }),
      );
      this.material.reload();
    } catch (error) {
      this.toast.error(toApiError(error).message);
    } finally {
      this.requesting.set(false);
    }
  }

  protected async act(batchId: string, action: 'cancel' | 'retry'): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`/api/admin/generations/${batchId}/${action}`, {}));
      this.material.reload();
    } catch (error) {
      this.toast.error(toApiError(error).message);
    }
  }

  protected async remove(document: TopicDocument): Promise<void> {
    this.removing.set(document.fileName);
    if (!(await this.confirm().ask())) return;
    try {
      await firstValueFrom(this.http.delete(`/api/admin/documents/${document.id}`));
      this.material.reload();
      this.store.resource.reload();
    } catch (error) {
      this.toast.error(toApiError(error).message);
    }
  }

  protected questions(count: number): string {
    return plural(count, 'pregunta', 'preguntas');
  }

  protected size(document: TopicDocument): string {
    const words = plural(document.wordCount, 'palabra', 'palabras');
    return document.pageCount === null
      ? words
      : `${plural(document.pageCount, 'página', 'páginas')} · ${words}`;
  }

  protected emptyPages({ emptyPages }: TopicDocument): string {
    const shown = emptyPages.slice(0, 10).join(', ') + (emptyPages.length > 10 ? '…' : '');
    return emptyPages.length === 1
      ? `La página ${shown} no tiene texto: puede ser una imagen o estar en blanco. No saldrán preguntas de ella.`
      : `${emptyPages.length} páginas no tienen texto (${shown}): pueden ser imágenes o estar en blanco. No saldrán preguntas de ellas.`;
  }

  /** About one question for every 150 words. */
  protected suggested(document: TopicDocument): number {
    return Math.min(50, Math.max(5, Math.round(document.wordCount / 150 / 5) * 5));
  }

  protected progress({ generation }: TopicDocument, online: boolean): string {
    if (!generation) return '';
    const saved = plural(generation.created, 'pregunta guardada', 'preguntas guardadas');
    if (!online) return `En espera del generador. ${saved} de ${generation.requested}.`;
    return `${generation.running ? 'Escribiendo y comprobando' : 'En cola'}… ${saved} de ${generation.requested}.`;
  }
}
