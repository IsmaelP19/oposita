import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { Logo } from '../../layout/logo';

@Component({
  selector: 'app-offline-page',
  imports: [Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
      <app-logo class="mb-8" />
      <h1 class="text-3xl">No hay conexión</h1>
      <p class="mt-2 text-muted">
        Oposita necesita conexión para cargar las preguntas y guardar tu progreso.
      </p>
      <button type="button" class="btn btn-primary mt-7" (click)="retry()">Reintentar</button>
    </main>
  `,
})
export class OfflinePage {
  private readonly router = inject(Router);
  readonly volver = input<string>();

  protected retry(): void {
    const target = this.volver();
    void this.router.navigateByUrl(target && /^\/(?!\/)/.test(target) ? target : '/');
  }
}
