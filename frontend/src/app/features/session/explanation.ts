import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { Correction } from '../../core/models';

@Component({
  selector: 'app-explanation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let data = correction();
    <p class="whitespace-pre-line break-words">
      {{ data.explanation ?? 'Esta pregunta todavía no tiene explicación.' }}
    </p>
    @if (data.source || data.reference) {
      <dl class="mt-3 text-sm text-muted">
        @if (data.source) {
          <div>
            <dt class="mr-1 inline font-semibold">Fuente:</dt>
            <dd class="inline break-words">{{ data.source }}</dd>
          </div>
        }
        @if (data.reference) {
          <div>
            <dt class="mr-1 inline font-semibold">Referencia:</dt>
            <dd class="inline break-words">{{ data.reference }}</dd>
          </div>
        }
      </dl>
    }
  `,
  host: { class: 'block' },
})
export class Explanation {
  readonly correction = input.required<Correction>();
}
