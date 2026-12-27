import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { ListedCard } from '../../core/models';
import { ReportQuestion } from '../session/report-question';

export const CARD_STATES = {
  NEW: { label: 'Nueva', plural: 'Nuevas', tag: 'tag-brand' },
  DUE: { label: 'Por repasar', plural: 'Por repasar', tag: 'tag-warn' },
  LEARNING: { label: 'En repaso', plural: 'En repaso', tag: '' },
  CONSOLIDATED: { label: 'Consolidada', plural: 'Consolidadas', tag: 'tag-good' },
};

/** A card to look up. Its answer stays hidden until asked for. */
@Component({
  selector: 'app-card-item',
  imports: [ReportQuestion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="flex flex-wrap gap-1.5">
      @if (showTopic()) {
        <span class="tag max-w-full !whitespace-normal">
          {{ card().topicNumber }}. {{ card().topicTitle }}
        </span>
      }
      <span class="tag {{ state().tag }}">{{ state().label }}</span>
      @if (card().reported) {
        <span class="tag tag-warn">Con aviso</span>
      }
    </p>
    <p class="mt-2 font-medium break-words whitespace-pre-line">{{ card().front }}</p>
    @if (isOpen()) {
      <div class="mt-2 rounded-xl bg-raised p-4">
        <p class="break-words whitespace-pre-line">{{ card().back }}</p>
        @if (card().source; as source) {
          <p class="mt-2 text-sm break-words text-muted">Fuente: {{ source }}</p>
        }
        <app-report-question
          kind="cards"
          [questionId]="card().id"
          [reported]="card().reported"
          (reportedChange)="reportedChange.emit()"
        />
      </div>
    }
    @if (!alwaysOpen()) {
      <button
        type="button"
        class="btn btn-secondary btn-small mt-3"
        [attr.aria-expanded]="isOpen()"
        (click)="asked.set(!asked())"
      >
        {{ isOpen() ? 'Ocultar respuesta' : 'Ver respuesta' }}
      </button>
    }
  `,
  host: { class: 'block' },
})
export class CardItem {
  readonly card = input.required<ListedCard>();
  readonly showTopic = input(false);
  readonly alwaysOpen = input(false);
  readonly reportedChange = output();
  protected readonly asked = signal(false);
  protected readonly isOpen = computed(() => this.alwaysOpen() || this.asked());
  protected readonly state = computed(() => CARD_STATES[this.card().state]);
}
