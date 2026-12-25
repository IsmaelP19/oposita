import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { toApiError } from '../../core/errors';
import type { OppositionData } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { OppositionForm } from './opposition-form';
import { OppositionStore } from './opposition.store';

@Component({
  selector: 'app-opposition-data-page',
  imports: [OppositionForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.opposition(); as opposition) {
      <app-opposition-form
        submitLabel="Guardar cambios"
        [initial]="opposition"
        [busy]="busy()"
        [error]="error()"
        (save)="update($event)"
      />
    }
  `,
})
export class OppositionDataPage {
  protected readonly store = inject(OppositionStore);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected async update(data: OppositionData): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await firstValueFrom(this.http.put(`/api/admin/oppositions/${this.store.id()}`, data));
      this.store.resource.reload();
      this.toast.info('Cambios guardados.');
    } catch (error) {
      this.error.set(toApiError(error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
