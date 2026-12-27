import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Logo } from '../app/layout/logo';

/** Instead of the page for being offline, which cannot happen without a server. */
@Component({
  selector: 'app-broken-page',
  imports: [Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
      <app-logo class="mb-8" />
      <h1 class="text-3xl">No se han podido abrir tus datos</h1>
      <p class="mt-2 text-muted">
        Cierra Oposita y vuelve a abrirla. Si sigue igual, reinstálala y restaura tu copia de
        iCloud: reinstalar borra lo que no esté copiado.
      </p>
      <button type="button" class="btn btn-primary mt-7" (click)="retry()">Reintentar</button>
    </main>
  `,
})
export class BrokenPage {
  protected retry(): void {
    location.replace('/');
  }
}
