import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';

/** Shown by the study pages when the user has not chosen an opposition. */
@Component({
  selector: 'app-no-opposition',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card py-10 text-center">
      <h2 class="text-xl">Elige qué oposición preparas</h2>
      <p class="mx-auto mt-2 max-w-sm text-muted">
        Los tests, los simulacros y las estadísticas se organizan por oposición.
      </p>
      <a routerLink="/ajustes" class="btn btn-primary mt-5">Elegir oposición</a>
      @if (auth.isAdmin()) {
        <a routerLink="/admin" class="btn btn-quiet mt-5">Crear una</a>
      }
    </div>
  `,
})
export class NoOpposition {
  protected readonly auth = inject(AuthService);
}
