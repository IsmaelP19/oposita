import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { toApiError } from '../../core/errors';
import { plural } from '../../core/labels';
import type { AdminTopic, TopicData } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Icon } from '../../shared/icon';
import { Empty } from '../../shared/states';
import { OppositionStore } from './opposition.store';

@Component({
  selector: 'app-topics-page',
  imports: [ConfirmDialog, Empty, FormsModule, Icon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex items-center justify-between gap-3">
      <h2 class="text-xl">Temas</h2>
      <button type="button" class="btn btn-secondary btn-small" (click)="open()">
        <app-icon name="plus" /> Añadir tema
      </button>
    </div>
    <ul class="mt-3 divide-y divide-line">
      @for (topic of store.opposition()?.topics; track topic.id) {
        <li class="flex items-start gap-1 py-3">
          <div class="min-w-0 flex-1">
            <p class="font-semibold">{{ topic.number }}. {{ topic.title }}</p>
            @if (topic.description) {
              <p class="mt-0.5 text-sm text-muted">{{ topic.description }}</p>
            }
            <p class="flex flex-wrap gap-x-5 text-sm font-semibold text-brand-ink">
              <a
                class="inline-flex min-h-11 items-center"
                routerLink="../preguntas"
                [queryParams]="{ tema: topic.id }"
              >
                {{ count(topic) }}
              </a>
              <a class="inline-flex min-h-11 items-center" [routerLink]="topic.id">
                {{ material(topic) }}
              </a>
            </p>
          </div>
          <button
            type="button"
            class="btn-icon"
            [attr.aria-label]="'Editar el tema ' + topic.number"
            (click)="open(topic)"
          >
            <app-icon name="edit" />
          </button>
          <button
            type="button"
            class="btn-icon"
            [attr.aria-label]="'Eliminar el tema ' + topic.number"
            (click)="remove(topic)"
          >
            <app-icon name="trash" />
          </button>
        </li>
      } @empty {
        <li>
          <app-empty title="Todavía no hay temas">
            Añádelos antes de crear o importar preguntas.
          </app-empty>
        </li>
      }
    </ul>

    <dialog #dialog class="modal modal-sheet" aria-labelledby="topic-title">
      <h2 id="topic-title" class="text-xl">{{ editing() ? 'Editar tema' : 'Añadir tema' }}</h2>
      <form #f="ngForm" class="mt-4 space-y-4" (ngSubmit)="f.valid && save()">
        <div>
          <label class="label" for="number">Número</label>
          <input
            id="number"
            name="number"
            type="number"
            class="field !w-28"
            required
            min="1"
            max="999"
            [(ngModel)]="number"
          />
        </div>
        <div>
          <label class="label" for="title">Título</label>
          <input
            id="title"
            name="title"
            class="field"
            required
            minlength="2"
            maxlength="300"
            [(ngModel)]="title"
          />
        </div>
        <div>
          <label class="label" for="description">Contenido</label>
          <textarea
            id="description"
            name="description"
            class="field"
            rows="4"
            maxlength="2000"
            [(ngModel)]="description"
          ></textarea>
        </div>
        <div>
          <label class="label" for="summary">Resumen para estudiar</label>
          <textarea
            id="summary"
            name="summary"
            class="field font-mono !text-sm"
            rows="8"
            maxlength="50000"
            [(ngModel)]="summary"
          ></textarea>
          <p class="hint">En Markdown. Se lee en la página del tema.</p>
        </div>
        @if (error()) {
          <p role="alert" class="notice bg-bad-soft text-bad-ink">{{ error() }}</p>
        }
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" class="btn btn-secondary" (click)="dialog.close()">Cancelar</button>
          <button type="submit" class="btn btn-primary" [disabled]="f.invalid">Guardar</button>
        </div>
      </form>
    </dialog>

    <app-confirm-dialog
      #confirm
      heading="¿Eliminar el tema?"
      confirmLabel="Eliminar"
      [danger]="true"
    >
      Se eliminará «{{ removing() }}». Los resultados anteriores se conservan.
    </app-confirm-dialog>
  `,
})
export class TopicsPage {
  protected readonly store = inject(OppositionStore);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly confirm = viewChild.required<ConfirmDialog>('confirm');

  protected readonly editing = signal<AdminTopic | null>(null);
  protected readonly number = signal(1);
  protected readonly title = signal('');
  protected readonly description = signal('');
  protected readonly summary = signal('');
  protected readonly error = signal('');
  protected readonly removing = signal('');

  protected count(topic: AdminTopic): string {
    return plural(topic.questionCount, 'pregunta', 'preguntas');
  }

  protected material(topic: AdminTopic): string {
    return topic.documentCount === 0
      ? 'Subir material'
      : `Material (${plural(topic.documentCount, 'archivo', 'archivos')})`;
  }

  protected open(topic: AdminTopic | null = null): void {
    const topics = this.store.opposition()?.topics ?? [];
    this.editing.set(topic);
    this.number.set(topic?.number ?? Math.max(0, ...topics.map((item) => item.number)) + 1);
    this.title.set(topic?.title ?? '');
    this.description.set(topic?.description ?? '');
    this.summary.set(topic?.summary ?? '');
    this.error.set('');
    this.dialog().nativeElement.showModal();
  }

  protected async save(): Promise<void> {
    const topic = this.editing();
    const data: TopicData = {
      number: this.number(),
      title: this.title(),
      description: this.description(),
      summary: this.summary(),
    };
    try {
      await firstValueFrom(
        topic
          ? this.http.put(`/api/admin/topics/${topic.id}`, data)
          : this.http.post(`/api/admin/oppositions/${this.store.id()}/topics`, data),
      );
      this.dialog().nativeElement.close();
      this.store.resource.reload();
    } catch (error) {
      this.error.set(toApiError(error).message);
    }
  }

  protected async remove(topic: AdminTopic): Promise<void> {
    this.removing.set(`${topic.number}. ${topic.title}`);
    if (!(await this.confirm().ask())) return;
    try {
      await firstValueFrom(this.http.delete(`/api/admin/topics/${topic.id}`));
      this.store.resource.reload();
      this.toast.info('Tema eliminado.');
    } catch (error) {
      this.toast.error(toApiError(error).message);
    }
  }
}
