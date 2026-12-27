import { HttpClient, httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom, type Observable } from 'rxjs';
import { toApiError } from '../../core/errors';
import { plural } from '../../core/labels';
import type { AdminCard, CardData, CardImport, Page } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Icon } from '../../shared/icon';
import { Pager } from '../../shared/pager';
import { Empty, LoadError, Loading } from '../../shared/states';
import { OppositionStore } from './opposition.store';

const VISIBLE_ERRORS = 20;

/** The cards of the bank: to write, correct and import them. */
@Component({
  selector: 'app-admin-cards-page',
  imports: [ConfirmDialog, Empty, FormsModule, Icon, LoadError, Loading, Pager],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="text-xl">Tarjetas</h2>
      <div class="flex gap-2">
        <label
          class="btn btn-secondary btn-small cursor-pointer focus-within:outline-2 focus-within:outline-brand"
        >
          <app-icon name="upload" /> Importar
          <input
            type="file"
            class="sr-only"
            accept=".json,application/json"
            [disabled]="busy()"
            (change)="pick($any($event.target))"
          />
        </label>
        <button type="button" class="btn btn-secondary btn-small" (click)="open()">
          <app-icon name="plus" /> Añadir tarjeta
        </button>
      </div>
    </div>

    <details class="mt-2">
      <summary class="py-1.5 text-sm font-semibold text-brand-ink">
        Ver el formato para importar
      </summary>
      <pre
        class="mt-2 overflow-x-auto rounded-xl bg-raised p-4 text-xs leading-relaxed"
        tabindex="0"
        >{{ example() }}</pre>
      <p class="hint">
        «source» es opcional. Las tarjetas cuyo «externalId» ya existe se actualizan y conservan tu
        progreso.
      </p>
    </details>

    <div aria-live="polite">
      @if (errors().length > 0) {
        <div role="alert" class="notice mt-3 bg-bad-soft text-bad-ink">
          <p class="font-semibold">El archivo no se puede importar</p>
          <ul class="mt-1 list-disc space-y-0.5 pl-5">
            @for (error of errors().slice(0, visibleErrors); track $index) {
              <li class="break-words">{{ error }}</li>
            }
          </ul>
          @if (errors().length > visibleErrors) {
            <p class="mt-1">Y {{ errors().length - visibleErrors }} más.</p>
          }
        </div>
      }
      @if (preview(); as result) {
        <div class="notice mt-3 bg-raised">
          <p class="font-semibold">{{ describe(result) }}</p>
          <div class="mt-3 flex flex-wrap gap-2">
            @if (result.created + result.updated > 0) {
              <button
                type="button"
                class="btn btn-primary btn-small"
                [disabled]="busy()"
                (click)="commit()"
              >
                Importar
              </button>
            }
            <button
              type="button"
              class="btn btn-secondary btn-small"
              [disabled]="busy()"
              (click)="preview.set(null)"
            >
              Cancelar
            </button>
          </div>
        </div>
      }
    </div>

    <div class="mt-3 grid gap-2.5 sm:grid-cols-2">
      <input
        type="search"
        class="field"
        placeholder="Buscar por texto o ID"
        aria-label="Buscar tarjetas"
        (change)="search.set($any($event.target).value.trim())"
      />
      <select class="field" aria-label="Tema" (change)="topicFilter.set($any($event.target).value)">
        <option value="">Todos los temas</option>
        @for (topic of store.opposition()?.topics; track topic.id) {
          <option [value]="topic.id">{{ topic.number }}. {{ topic.title }}</option>
        }
      </select>
    </div>

    @if (onlyReported()) {
      <p class="notice mt-3 flex flex-wrap items-center gap-x-4 bg-raised">
        Solo se muestran las que tienen un aviso sin revisar.
        <button
          type="button"
          class="min-h-11 font-semibold text-brand-ink"
          (click)="onlyReported.set(false)"
        >
          Ver todas
        </button>
      </p>
    } @else if (store.opposition()?.reportedCards; as reported) {
      <p class="notice mt-3 flex flex-wrap items-center gap-x-4 bg-warn-soft text-warn-ink">
        {{ count(reported) }} con un aviso de que algo está mal.
        <button
          type="button"
          class="min-h-11 font-semibold underline"
          (click)="onlyReported.set(true)"
        >
          Revisar
        </button>
      </p>
    }

    @if (cards.hasValue()) {
      @let data = cards.value();
      <p class="mt-3 text-sm text-muted" aria-live="polite">{{ count(data.total) }}</p>
      <ul class="mt-1 divide-y divide-line">
        @for (card of data.items; track card.id) {
          <li class="flex items-start gap-1 py-3.5">
            <div class="min-w-0 flex-1">
              <p class="flex flex-wrap gap-1.5">
                <span class="tag">{{ card.externalId }}</span>
                <span class="tag">Tema {{ card.topic.number }}</span>
                @if (card.reports.length > 0) {
                  <span class="tag tag-warn">Con aviso</span>
                }
              </p>
              <p class="mt-1.5 font-medium break-words">{{ card.front }}</p>
              <p class="mt-0.5 text-sm break-words whitespace-pre-line text-muted">
                {{ card.back }}
              </p>
              @for (report of card.reports; track $index) {
                @if (report.note) {
                  <p class="mt-0.5 text-sm break-words text-warn-ink">«{{ report.note }}»</p>
                }
              }
              @if (card.reports.length > 0) {
                <button
                  type="button"
                  class="btn btn-quiet btn-small -ml-3"
                  [disabled]="busy()"
                  (click)="resolve(card)"
                >
                  Está bien: quitar el aviso
                </button>
              }
            </div>
            <button
              type="button"
              class="btn-icon"
              [attr.aria-label]="'Editar la tarjeta ' + card.externalId"
              (click)="open(card)"
            >
              <app-icon name="edit" />
            </button>
            <button
              type="button"
              class="btn-icon"
              [disabled]="busy()"
              [attr.aria-label]="'Eliminar la tarjeta ' + card.externalId"
              (click)="remove(card)"
            >
              <app-icon name="trash" />
            </button>
          </li>
        } @empty {
          <li>
            <app-empty icon="cards" title="No hay tarjetas que mostrar">
              Añade una, importa un archivo o cambia los filtros.
            </app-empty>
          </li>
        }
      </ul>
      <app-pager [data]="data" [(page)]="page" />
    } @else if (cards.error()) {
      <app-load-error class="mt-4 block" [error]="cards.error()" (retry)="cards.reload()" />
    } @else {
      <app-loading class="mt-4 block" />
    }

    <dialog #dialog class="modal modal-sheet" aria-labelledby="card-title">
      <h2 id="card-title" class="text-xl">
        {{ editing() ? 'Editar tarjeta' : 'Añadir tarjeta' }}
      </h2>
      <form #f="ngForm" class="mt-4 space-y-4" (ngSubmit)="f.valid && save()">
        <div>
          <label class="label" for="card-topic">Tema</label>
          <select
            id="card-topic"
            name="topicId"
            class="field"
            required
            [ngModel]="draft().topicId"
            (ngModelChange)="edit({ topicId: $event })"
          >
            @for (topic of store.opposition()?.topics; track topic.id) {
              <option [value]="topic.id">{{ topic.number }}. {{ topic.title }}</option>
            }
          </select>
        </div>
        <div>
          <label class="label" for="front">Pregunta</label>
          <textarea
            id="front"
            name="front"
            class="field"
            rows="2"
            required
            maxlength="500"
            [ngModel]="draft().front"
            (ngModelChange)="edit({ front: $event })"
          ></textarea>
        </div>
        <div>
          <label class="label" for="back">Respuesta</label>
          <textarea
            id="back"
            name="back"
            class="field"
            rows="3"
            required
            maxlength="1000"
            [ngModel]="draft().back"
            (ngModelChange)="edit({ back: $event })"
          ></textarea>
        </div>
        <div>
          <label class="label" for="source">Fuente (opcional)</label>
          <input
            id="source"
            name="source"
            class="field"
            maxlength="1000"
            [ngModel]="draft().source"
            (ngModelChange)="edit({ source: $event })"
          />
        </div>
        @if (error()) {
          <p role="alert" class="notice bg-bad-soft text-bad-ink">{{ error() }}</p>
        }
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" class="btn btn-secondary" (click)="dialog.close()">Cancelar</button>
          <button type="submit" class="btn btn-primary" [disabled]="f.invalid || busy()">
            Guardar
          </button>
        </div>
      </form>
    </dialog>

    <app-confirm-dialog
      #confirm
      heading="¿Eliminar la tarjeta?"
      confirmLabel="Eliminar"
      [danger]="true"
    >
      Se borra también tu progreso en ella. No se puede deshacer.
    </app-confirm-dialog>
  `,
})
export class AdminCardsPage {
  protected readonly store = inject(OppositionStore);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly confirm = viewChild.required<ConfirmDialog>('confirm');

  protected readonly search = signal('');
  protected readonly topicFilter = signal('');
  protected readonly onlyReported = signal(false);
  private readonly filters = computed(() => ({
    oppositionId: this.store.id() ?? '',
    ...(this.search() && { search: this.search() }),
    ...(this.topicFilter() && { topicId: this.topicFilter() }),
    ...(this.onlyReported() && { reported: 'true' }),
  }));
  protected readonly page = linkedSignal({ source: this.filters, computation: () => 1 });
  protected readonly cards = httpResource<Page<AdminCard>>(() =>
    this.store.id()
      ? { url: '/api/admin/cards', params: { ...this.filters(), page: this.page() } }
      : undefined,
  );

  protected readonly busy = signal(false);
  protected readonly editing = signal<AdminCard | null>(null);
  protected readonly draft = signal<CardData>({ topicId: '', front: '', back: '', source: '' });
  protected readonly error = signal('');

  protected readonly visibleErrors = VISIBLE_ERRORS;
  protected readonly errors = signal<string[]>([]);
  protected readonly preview = signal<CardImport | null>(null);
  private file: unknown;

  protected readonly example = computed(() =>
    JSON.stringify(
      {
        schemaVersion: 1,
        oppositionSlug: this.store.opposition()?.slug,
        cards: [
          {
            externalId: 'DATO-REDES-001',
            topicNumber: 1,
            front: '¿Qué puerto usa HTTPS?',
            back: '443/TCP',
            source: 'IANA, registro de puertos',
          },
        ],
      },
      null,
      2,
    ),
  );

  protected open(card: AdminCard | null = null): void {
    this.editing.set(card);
    this.draft.set({
      topicId:
        card?.topic.id ?? (this.topicFilter() || (this.store.opposition()?.topics[0]?.id ?? '')),
      front: card?.front ?? '',
      back: card?.back ?? '',
      source: card?.source ?? '',
    });
    this.error.set('');
    this.dialog().nativeElement.showModal();
  }

  protected edit(changes: Partial<CardData>): void {
    this.draft.update((draft) => ({ ...draft, ...changes }));
  }

  protected async save(): Promise<void> {
    const card = this.editing();
    this.busy.set(true);
    try {
      await firstValueFrom(
        card
          ? this.http.put(`/api/admin/cards/${card.id}`, this.draft())
          : this.http.post('/api/admin/cards', this.draft()),
      );
      this.dialog().nativeElement.close();
      this.reload();
    } catch (error) {
      this.error.set(toApiError(error).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected resolve({ id }: AdminCard): Promise<void> {
    return this.change(this.http.post(`/api/admin/cards/${id}/resolve-reports`, {}));
  }

  protected async remove({ id }: AdminCard): Promise<void> {
    if (await this.confirm().ask()) await this.change(this.http.delete(`/api/admin/cards/${id}`));
  }

  protected async pick(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    // Allows choosing the same file again after correcting it.
    input.value = '';
    if (!file) return;
    this.preview.set(null);
    this.errors.set([]);
    try {
      this.file = JSON.parse(await file.text());
    } catch (error) {
      this.errors.set([`No es un JSON válido: ${(error as Error).message}`]);
      return;
    }
    const result = await this.import(true);
    if (!result) return;
    this.errors.set(result.errors);
    if (result.errors.length === 0) this.preview.set(result);
  }

  protected async commit(): Promise<void> {
    const result = await this.import(false);
    if (!result) return;
    this.preview.set(null);
    this.toast.info('Tarjetas importadas.');
    this.reload();
  }

  protected describe({ created, updated, unchanged }: CardImport): string {
    const parts = [
      ...(created ? [plural(created, 'nueva', 'nuevas')] : []),
      ...(updated ? [plural(updated, 'se actualiza', 'se actualizan')] : []),
      ...(unchanged ? [`${unchanged} sin cambios`] : []),
    ];
    return `${parts.join(', ')}.`;
  }

  protected count(total: number): string {
    return plural(total, 'tarjeta', 'tarjetas');
  }

  private async import(preview: boolean): Promise<CardImport | null> {
    this.busy.set(true);
    try {
      return await firstValueFrom(
        this.http.post<CardImport>('/api/admin/cards/import', {
          oppositionId: this.store.id(),
          file: this.file,
          preview,
        }),
      );
    } catch (error) {
      this.errors.set([toApiError(error).message]);
      return null;
    } finally {
      this.busy.set(false);
    }
  }

  private async change(request: Observable<unknown>): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(request);
      this.reload();
    } catch (error) {
      this.toast.error(toApiError(error).message);
    } finally {
      this.busy.set(false);
    }
  }

  private reload(): void {
    this.cards.reload();
    this.store.resource.reload();
  }
}
