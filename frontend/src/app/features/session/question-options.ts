import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { optionLetter } from '../../core/labels';
import type { SessionQuestion } from '../../core/models';
import { Icon } from '../../shared/icon';

type OptionState = 'plain' | 'marked' | 'good' | 'bad' | 'dimmed';

const ROW: Record<OptionState, string> = {
  plain: 'border-line bg-surface',
  marked: 'border-brand bg-brand-soft',
  good: 'border-good bg-good-soft',
  bad: 'border-bad bg-bad-soft',
  dimmed: 'border-line bg-surface text-muted',
};

const BUBBLE: Record<OptionState, string> = {
  plain: '',
  marked: 'bubble-marked',
  good: 'bubble-good',
  bad: 'bubble-bad',
  dimmed: '',
};

/** Options of a question, before and after being corrected. */
@Component({
  selector: 'app-question-options',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="space-y-2.5">
      @for (option of question().options; track $index) {
        @let state = stateOf($index);
        <li>
          @if (interactive()) {
            <button
              type="button"
              class="flex min-h-15 w-full items-center gap-3.5 rounded-2xl border-2 p-3 text-left transition-colors duration-150 {{
                row[state]
              }}"
              [class.hover:border-brand]="state === 'plain'"
              [attr.aria-pressed]="$index === question().selectedIndex || $index === pending()"
              [disabled]="pending() !== null"
              (click)="choose.emit($index)"
            >
              <span class="bubble {{ bubble[state] }}" aria-hidden="true">{{
                letter($index)
              }}</span>
              <span class="sr-only">{{ letter($index) }}.</span>
              <span class="min-w-0 break-words">{{ option }}</span>
            </button>
          } @else {
            <div
              class="flex min-h-15 items-center gap-3.5 rounded-2xl border-2 p-3 {{ row[state] }}"
            >
              <span class="bubble {{ bubble[state] }}" aria-hidden="true">
                @if (state === 'good') {
                  <app-icon name="check" />
                } @else if (state === 'bad') {
                  <app-icon name="close" />
                } @else {
                  {{ letter($index) }}
                }
              </span>
              <span class="min-w-0 break-words">
                <span class="sr-only">{{ describe($index) }}</span>
                {{ option }}
              </span>
            </div>
          }
        </li>
      }
    </ul>
  `,
})
export class QuestionOptions {
  readonly question = input.required<SessionQuestion>();
  readonly interactive = input(false);
  /** Option being sent. Blocks further choices until the reply arrives. */
  readonly pending = input<number | null>(null);
  readonly choose = output<number>();

  protected readonly letter = optionLetter;
  protected readonly row = ROW;
  protected readonly bubble = BUBBLE;

  protected stateOf(index: number): OptionState {
    const { correction, selectedIndex } = this.question();
    if (!correction) {
      return index === selectedIndex || index === this.pending() ? 'marked' : 'plain';
    }
    if (index === correction.correctIndex) return 'good';
    return index === selectedIndex ? 'bad' : 'dimmed';
  }

  protected describe(index: number): string {
    const { correction, selectedIndex } = this.question();
    const notes = [this.letter(index)];
    if (index === correction?.correctIndex) notes.push('Respuesta correcta');
    if (index === selectedIndex) notes.push('Tu respuesta');
    return `${notes.join('. ')}:`;
  }
}
