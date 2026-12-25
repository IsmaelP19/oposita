import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { TopicProgress } from '../core/models';
import { ProgressBar } from './progress-bar';

const COLLAPSED_COUNT = 8;

/** Topics with the share of their questions already answered right. */
@Component({
  selector: 'app-topic-list',
  imports: [ProgressBar, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="space-y-1">
      @for (topic of visible(); track topic.id) {
        <li>
          <a
            routerLink="/practicar"
            [queryParams]="{ tema: topic.id }"
            class="-mx-2 block rounded-xl px-2 py-2 transition-colors hover:bg-raised"
          >
            <span class="mb-1.5 flex items-baseline gap-2 text-sm">
              <span class="tabular w-5 shrink-0 text-right text-muted">{{ topic.number }}</span>
              <span class="min-w-0 flex-1 truncate font-medium">{{ topic.title }}</span>
              <span class="tabular shrink-0 text-muted">
                {{ topic.correctCount + topic.consolidatedCount }}/{{ topic.questionCount }}
              </span>
            </span>
            <app-progress-bar
              class="ml-7"
              [label]="'Preguntas acertadas del tema ' + topic.number"
              [value]="topic.correctCount + topic.consolidatedCount"
              [max]="topic.questionCount"
            />
          </a>
        </li>
      }
    </ol>
    @if (topics().length > collapsedCount) {
      <button
        type="button"
        class="btn btn-quiet btn-small mt-2 w-full"
        [attr.aria-expanded]="expanded()"
        (click)="expanded.set(!expanded())"
      >
        {{ expanded() ? 'Ver menos' : 'Ver los ' + topics().length + ' temas' }}
      </button>
    }
  `,
})
export class TopicList {
  readonly topics = input.required<TopicProgress[]>();
  protected readonly collapsedCount = COLLAPSED_COUNT;
  protected readonly expanded = signal(false);
  protected readonly visible = computed(() =>
    this.expanded() ? this.topics() : this.topics().slice(0, COLLAPSED_COUNT),
  );
}
