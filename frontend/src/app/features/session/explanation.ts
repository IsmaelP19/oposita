import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import type { Correction } from '../../core/models';
import { ReportQuestion } from './report-question';
import { RetireQuestion } from './retire-question';

const WRONG_OPTIONS = /\n+Por qué no las otras:\n/;

/** Separates the reasons against the wrong options, one per line: «- option: reason». */
export function splitExplanation(text: string) {
  const [why, wrong, ...rest] = text.split(WRONG_OPTIONS);
  const reasons = (wrong ?? '')
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => /^- (?:«(.+?)»|([^:]+)): (.+)$/.exec(line));
  // Written by hand or by the generator in another way: shown as it is.
  if (rest.length > 0 || reasons.length === 0 || reasons.includes(null)) {
    return { why: text, wrong: [] };
  }
  return {
    why,
    wrong: reasons.map((match) => ({ option: match![1] ?? match![2], reason: match![3] })),
  };
}

@Component({
  selector: 'app-explanation',
  imports: [ReportQuestion, RetireQuestion, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let data = correction();
    <p class="whitespace-pre-line break-words">
      {{ explanation().why }}
    </p>
    @if (explanation().wrong.length > 0) {
      <section class="mt-4" aria-label="Por qué no las otras">
        <p class="text-sm font-semibold">Por qué no las otras</p>
        <ul class="mt-2 grid grid-cols-1 gap-3">
          @for (item of explanation().wrong; track $index) {
            <li class="border-l-4 border-line pl-3 break-words">
              <span class="block font-semibold">{{ item.option }}</span>
              {{ item.reason }}
            </li>
          }
        </ul>
      </section>
    }
    @if (data.isGenerated) {
      <section class="mt-4 border-t border-line pt-3" aria-label="Fuente de la respuesta">
        <p class="text-sm font-semibold">De dónde sale la respuesta</p>
        @if (data.reference) {
          <blockquote class="mt-1.5 border-l-4 border-brand pl-3 break-words">
            {{ data.reference }}
          </blockquote>
        }
        @if (data.source) {
          <p class="mt-1.5 text-sm break-words text-muted">{{ data.source }}</p>
        }
        @if (data.documentId) {
          <a
            class="inline-flex min-h-11 items-center text-sm font-semibold text-brand-ink underline"
            target="_blank"
            [routerLink]="['/documentos', data.documentId]"
            [queryParams]="{ pagina: data.sourcePage }"
          >
            {{ data.sourcePage ? 'Leer la página en el tema' : 'Leer el tema' }}
          </a>
        }
        <p class="mt-3 text-sm text-muted">
          Pregunta generada con IA: puede tener errores. Comprueba que la cita confirma la
          respuesta.
        </p>
      </section>
    } @else if (data.source || data.reference) {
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
    @if (questionId(); as id) {
      @if (auth.isAdmin()) {
        <app-retire-question [questionId]="id" />
      } @else {
        <app-report-question [questionId]="id" [(reported)]="reported" />
      }
    }
  `,
  host: { class: 'block' },
})
export class Explanation {
  protected readonly auth = inject(AuthService);

  readonly correction = input.required<Correction>();
  protected readonly explanation = computed(() =>
    splitExplanation(
      this.correction().explanation ?? 'Esta pregunta todavía no tiene explicación.',
    ),
  );
  /** Null when the question is no longer in the bank. */
  readonly questionId = input.required<string | null>();
  readonly reported = model(false);
}
