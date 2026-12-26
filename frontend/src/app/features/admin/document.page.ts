import { HttpClient, httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { toApiError } from '../../core/errors';
import type { DocumentText } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../shared/icon';
import { LoadError, Loading } from '../../shared/states';

@Component({
  selector: 'app-document-page',
  imports: [FormsModule, Icon, LoadError, Loading, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      routerLink="../.."
      class="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-muted hover:bg-raised"
    >
      <app-icon name="back" class="!size-4" /> Material del tema
    </a>
    @if (text.hasValue()) {
      <h2 class="mt-1 text-xl break-words">{{ text.value().fileName }}</h2>
      <label for="markdown" class="mt-1.5 block text-muted">
        Este es el texto del que salen las preguntas. Corrige lo que se haya convertido mal y borra
        lo que no sea del tema, como índices o publicidad.
        @if (text.value().pageCount !== null) {
          Deja las marcas «page»: sirven para decirte en qué página está cada respuesta.
        }
      </label>
      <textarea
        id="markdown"
        class="field mt-3 h-[60dvh] font-mono !text-sm leading-relaxed"
        spellcheck="false"
        [(ngModel)]="markdown"
      ></textarea>
      <div class="mt-3 flex flex-col-reverse gap-2 sm:flex-row">
        <a routerLink="../.." class="btn btn-secondary">
          {{ changed() ? 'Descartar cambios' : 'Volver' }}
        </a>
        <button
          type="button"
          class="btn btn-primary"
          [disabled]="saving() || !changed() || !markdown().trim()"
          (click)="save()"
        >
          Guardar
        </button>
      </div>
    } @else if (text.error()) {
      <app-load-error class="mt-4 block" [error]="text.error()" (retry)="text.reload()" />
    } @else {
      <app-loading class="mt-4 block" />
    }
  `,
})
export class DocumentPage {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  /** Route parameters. */
  readonly id = input.required<string>();
  readonly topicId = input.required<string>();
  readonly documentId = input.required<string>();

  protected readonly text = httpResource<DocumentText>(
    () => `/api/admin/documents/${this.documentId()}`,
  );
  private readonly original = computed(() =>
    this.text.hasValue() ? this.text.value().markdown : '',
  );
  protected readonly markdown = linkedSignal(() => this.original());
  protected readonly changed = computed(() => this.markdown() !== this.original());
  protected readonly saving = signal(false);

  protected async save(): Promise<void> {
    this.saving.set(true);
    try {
      await firstValueFrom(
        this.http.put(`/api/admin/documents/${this.documentId()}`, { markdown: this.markdown() }),
      );
      this.toast.info('Texto guardado.');
      await this.router.navigate(['/admin/oposiciones', this.id(), 'temas', this.topicId()]);
    } catch (error) {
      this.toast.error(toApiError(error).message);
    } finally {
      this.saving.set(false);
    }
  }
}
