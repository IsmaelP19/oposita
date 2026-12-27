import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { toApiError } from '../../core/errors';
import { optionLetter, plural } from '../../core/labels';
import type { ImportAction, ImportPreview, ImportRow, ImportSummary } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../shared/icon';
import { OppositionStore } from './opposition.store';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const VISIBLE_ROWS = 50;

const ACTIONS: Record<ImportAction, { label: string; one: string; tag: string }> = {
  CREATE: { label: 'Nuevas', one: 'Nueva', tag: 'tag-good' },
  UPDATE: { label: 'Se actualizan', one: 'Se actualiza', tag: 'tag-brand' },
  UNCHANGED: { label: 'Sin cambios', one: 'Sin cambios', tag: '' },
  DUPLICATE: { label: 'Duplicadas', one: 'Duplicada', tag: 'tag-warn' },
  INVALID: { label: 'Con errores', one: 'Con errores', tag: 'tag-bad' },
};

const FIELD_NAMES: Record<string, string> = {
  topicNumber: 'tema',
  type: 'tipo',
  difficulty: 'dificultad',
  statement: 'enunciado',
  options: 'opciones',
  correctOptionIndex: 'respuesta correcta',
  explanation: 'explicación',
  source: 'fuente',
  reference: 'referencia',
  tags: 'etiquetas',
  shuffleOptions: 'mezcla de opciones',
  caseName: 'supuesto',
  casePosition: 'orden en el supuesto',
};

@Component({
  selector: 'app-import-page',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="text-xl">Importar preguntas</h2>
    <p class="mt-1.5 text-muted">
      Revisa el resultado antes de guardar nada. Las preguntas cuyo «externalId» ya existe se
      actualizan.
    </p>

    <label
      class="mt-4 flex min-h-32 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-control p-5 text-center transition-colors focus-within:border-brand hover:bg-raised"
      [class.bg-brand-soft]="dragging()"
      (dragover)="$event.preventDefault(); dragging.set(true)"
      (dragleave)="dragging.set(false)"
      (drop)="drop($event)"
    >
      <app-icon name="upload" class="size-6 text-brand-ink" />
      <span class="font-semibold">{{ fileName() || 'Elige un archivo JSON' }}</span>
      <span class="text-sm text-muted">
        {{ fileName() ? 'Toca para elegir otro' : 'o arrástralo aquí (hasta 5 MB)' }}
      </span>
      <input
        type="file"
        class="sr-only"
        accept=".json,application/json"
        (change)="pick($any($event.target))"
      />
    </label>

    <details class="mt-3">
      <summary class="py-1.5 text-sm font-semibold text-brand-ink">Ver el formato</summary>
      <pre
        class="mt-2 overflow-x-auto rounded-xl bg-raised p-4 text-xs leading-relaxed"
        tabindex="0"
        >{{ example() }}</pre>
      <p class="hint">
        «type»: theoretical o practical. «difficulty»: easy, medium o hard. «correctOptionIndex»
        empieza en 0. Opcionales: explanation, source, reference, tags y shuffleOptions (false para
        opciones como «A y B son correctas»). Para agrupar preguntas en un supuesto práctico, usa
        juntos caseName (el nombre del supuesto) y casePosition (su orden, desde 1).
      </p>
    </details>

    <div aria-live="polite">
      @if (busy()) {
        <p class="mt-4 text-muted">Un momento…</p>
      }
      @if (errors().length > 0) {
        <div role="alert" class="notice mt-4 bg-bad-soft text-bad-ink">
          <p class="font-semibold">El archivo no se puede importar</p>
          <ul class="mt-1 list-disc space-y-0.5 pl-5">
            @for (error of errors(); track $index) {
              <li>{{ error }}</li>
            }
          </ul>
        </div>
      }
      @if (done(); as summary) {
        <div class="notice mt-4 bg-good-soft text-good-ink">
          <p class="font-semibold">Importación terminada</p>
          <p>{{ doneLabel(summary) }}</p>
        </div>
      }
    </div>

    @if (preview(); as preview) {
      <section class="mt-6" aria-labelledby="preview-title">
        <h3 id="preview-title" class="text-lg">Vista previa</h3>
        <div class="tabs mt-3" role="group" aria-label="Filtrar por resultado">
          <button
            type="button"
            class="tab"
            [class.tab-active]="filter() === null"
            [attr.aria-pressed]="filter() === null"
            (click)="filter.set(null)"
          >
            Todas <span class="tabular ml-1.5">{{ preview.summary.total }}</span>
          </button>
          @for (action of presentActions(); track action) {
            <button
              type="button"
              class="tab"
              [class.tab-active]="filter() === action"
              [attr.aria-pressed]="filter() === action"
              (click)="filter.set(action)"
            >
              {{ actions[action].label }}
              <span class="tabular ml-1.5">{{ preview.summary[action] }}</span>
            </button>
          }
        </div>

        <ul class="mt-2 divide-y divide-line">
          @for (row of visibleRows(); track row.index) {
            <li class="py-3.5">
              <p class="flex flex-wrap items-center gap-1.5">
                <span class="tag" [class]="actions[row.action].tag">
                  {{ actions[row.action].one }}
                </span>
                <span class="tag">{{ row.externalId ?? 'Pregunta ' + (row.index + 1) }}</span>
                @if (row.question) {
                  <span class="tag">Tema {{ row.question.topicNumber }}</span>
                }
              </p>
              @if (row.question; as question) {
                <details class="mt-1.5">
                  <summary class="font-medium break-words">{{ question.statement }}</summary>
                  <ol class="mt-2 space-y-1 text-sm">
                    @for (option of question.options; track $index) {
                      <li
                        [class]="
                          $index === question.correctOptionIndex
                            ? 'font-semibold text-good-ink'
                            : 'text-muted'
                        "
                      >
                        {{ letter($index) }}. {{ option }}
                        @if ($index === question.correctOptionIndex) {
                          (correcta)
                        }
                      </li>
                    }
                  </ol>
                  @if (question.explanation) {
                    <p class="mt-2 text-sm text-muted">{{ question.explanation }}</p>
                  }
                </details>
              }
              @for (note of notes(row); track $index) {
                <p
                  class="mt-1 text-sm"
                  [class]="row.action === 'INVALID' ? 'text-bad-ink' : 'text-muted'"
                >
                  {{ note }}
                </p>
              }
            </li>
          }
        </ul>
        @if (hiddenRows() > 0) {
          <button type="button" class="btn btn-quiet btn-small w-full" (click)="showMore()">
            Ver {{ hiddenRows() }} más
          </button>
        }

        <div class="mt-4 border-t border-line pt-4">
          @if (preview.summary.INVALID > 0) {
            <label class="mb-3 flex min-h-8 items-center gap-3">
              <input
                type="checkbox"
                class="check"
                [checked]="skipInvalid()"
                (change)="skipInvalid.set($any($event.target).checked)"
              />
              Importar el resto y descartar las que tienen errores
            </label>
          }
          <button
            type="button"
            class="btn btn-primary w-full sm:w-auto"
            [disabled]="!canImport()"
            (click)="commit()"
          >
            {{ importLabel() }}
          </button>
        </div>
      </section>
    }
  `,
})
export class ImportPage {
  private readonly store = inject(OppositionStore);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);

  protected readonly actions = ACTIONS;
  protected readonly letter = optionLetter;
  protected readonly dragging = signal(false);
  protected readonly fileName = signal('');
  protected readonly busy = signal(false);
  protected readonly errors = signal<string[]>([]);
  protected readonly preview = signal<ImportPreview | null>(null);
  protected readonly done = signal<ImportSummary | null>(null);
  protected readonly filter = signal<ImportAction | null>(null);
  protected readonly skipInvalid = signal(false);
  private readonly limit = signal(VISIBLE_ROWS);
  private file: unknown;

  protected readonly example = computed(() => {
    const opposition = this.store.opposition();
    return JSON.stringify(
      {
        schemaVersion: 1,
        oppositionSlug: opposition?.slug,
        questions: [
          {
            externalId: 'MAI-2026-T17-0001',
            topicNumber: 17,
            type: 'theoretical',
            difficulty: 'medium',
            statement: '¿Cuántos discos pueden fallar simultáneamente en un RAID 6?',
            options: ['Un disco', 'Dos discos', 'Tres discos'],
            correctOptionIndex: 1,
            explanation:
              'RAID 6 guarda doble paridad y tolera el fallo de dos discos.\n\nPor qué no las otras:\n- «Un disco»: es lo que tolera RAID 5, con paridad simple.\n- «Tres discos»: la doble paridad solo permite reconstruir dos.',
            source: null,
            tags: ['RAID', 'almacenamiento'],
          },
        ],
      },
      null,
      2,
    );
  });

  protected readonly presentActions = computed(() => {
    const summary = this.preview()?.summary;
    return (Object.keys(ACTIONS) as ImportAction[]).filter((action) => summary?.[action]);
  });
  private readonly filteredRows = computed(() => {
    const filter = this.filter();
    return (this.preview()?.rows ?? []).filter((row) => !filter || row.action === filter);
  });
  protected readonly visibleRows = computed(() => this.filteredRows().slice(0, this.limit()));
  protected readonly hiddenRows = computed(
    () => this.filteredRows().length - this.visibleRows().length,
  );

  private readonly writes = computed(() => {
    const summary = this.preview()?.summary;
    return summary ? summary.CREATE + summary.UPDATE : 0;
  });
  protected readonly canImport = computed(
    () =>
      !this.busy() &&
      this.writes() > 0 &&
      (this.preview()?.summary.INVALID === 0 || this.skipInvalid()),
  );
  protected readonly importLabel = computed(() =>
    this.writes() === 0
      ? 'No hay nada que importar'
      : `Importar ${plural(this.writes(), 'pregunta', 'preguntas')}`,
  );

  protected pick(input: HTMLInputElement): void {
    const file = input.files?.[0];
    // Allows choosing the same file again after correcting it.
    input.value = '';
    if (file) void this.load(file);
  }

  protected drop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files[0];
    if (file) void this.load(file);
  }

  private async load(file: File): Promise<void> {
    this.fileName.set(file.name);
    this.preview.set(null);
    this.done.set(null);
    this.errors.set([]);
    this.filter.set(null);
    this.skipInvalid.set(false);
    this.limit.set(VISIBLE_ROWS);
    if (file.size > MAX_FILE_BYTES) {
      this.errors.set(['El archivo supera los 5 MB. Divídelo en varios.']);
      return;
    }
    try {
      this.file = JSON.parse(await file.text());
    } catch (error) {
      this.errors.set([`No es un JSON válido: ${(error as Error).message}`]);
      return;
    }
    this.busy.set(true);
    try {
      const preview = await firstValueFrom(
        this.http.post<ImportPreview>('/api/admin/imports/preview', {
          oppositionId: this.store.id(),
          file: this.file,
        }),
      );
      if (preview.errors.length > 0) this.errors.set(preview.errors);
      else this.preview.set(preview);
    } catch (error) {
      this.errors.set([toApiError(error).message]);
    } finally {
      this.busy.set(false);
    }
  }

  protected async commit(): Promise<void> {
    this.busy.set(true);
    try {
      this.done.set(
        await firstValueFrom(
          this.http.post<ImportSummary>('/api/admin/imports', {
            oppositionId: this.store.id(),
            file: this.file,
            skipInvalid: this.skipInvalid(),
          }),
        ),
      );
      this.preview.set(null);
      this.fileName.set('');
      this.store.resource.reload();
      window.scrollTo({ top: 0 });
    } catch (error) {
      this.toast.error(toApiError(error).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected showMore(): void {
    this.limit.update((limit) => limit + VISIBLE_ROWS);
  }

  protected notes(row: ImportRow): string[] {
    if (row.action === 'INVALID') return row.errors;
    const notes = [...row.warnings];
    if (row.duplicateOf) notes.unshift(`Mismo contenido que ${row.duplicateOf}. No se importará.`);
    if (row.changes.length > 0) {
      const fields = row.changes.map((field) => FIELD_NAMES[field] ?? field);
      notes.unshift(`Cambia: ${fields.join(', ')}.`);
    }
    return notes;
  }

  protected doneLabel(summary: ImportSummary): string {
    const parts = [
      plural(summary.CREATE, 'pregunta nueva', 'preguntas nuevas'),
      plural(summary.UPDATE, 'actualizada', 'actualizadas'),
    ];
    if (summary.UNCHANGED) parts.push(`${summary.UNCHANGED} sin cambios`);
    if (summary.DUPLICATE) parts.push(plural(summary.DUPLICATE, 'duplicada', 'duplicadas'));
    if (summary.INVALID)
      parts.push(plural(summary.INVALID, 'descartada por errores', 'descartadas por errores'));
    return `${parts.join(', ')}.`;
  }
}
