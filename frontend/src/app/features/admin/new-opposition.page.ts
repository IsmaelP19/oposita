import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { toApiError } from '../../core/errors';
import type { OppositionData } from '../../core/models';
import { OppositionForm } from './opposition-form';

@Component({
  selector: 'app-new-opposition-page',
  imports: [OppositionForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1 class="page-title">Nueva oposición</h1>
      <app-opposition-form
        class="mt-5 block"
        submitLabel="Crear oposición"
        [busy]="busy()"
        [error]="error()"
        (save)="create($event)"
      />
    </div>
  `,
})
export class NewOppositionPage {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected async create(data: OppositionData): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const { id } = await firstValueFrom(
        this.http.post<{ id: string }>('/api/admin/oppositions', data),
      );
      await this.router.navigate(['/admin/oposiciones', id, 'temas']);
    } catch (error) {
      this.error.set(toApiError(error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
