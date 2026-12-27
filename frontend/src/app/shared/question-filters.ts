import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  model,
} from '@angular/core';

const SEARCH_DELAY_MS = 300;

/** Empty when it does not matter. */
export const NO_FILTERS = { topicId: '', type: '', difficulty: '', search: '' };

/** What to look for in the bank. */
@Component({
  selector: 'app-question-filters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <input
      type="search"
      class="field col-span-2 sm:col-span-1"
      [placeholder]="placeholder()"
      aria-label="Buscar preguntas"
      (input)="searchFor($any($event.target).value)"
    />
    <select
      class="field col-span-2 sm:col-span-1"
      aria-label="Tema"
      (change)="set({ topicId: $any($event.target).value })"
    >
      <option value="">Todos los temas</option>
      @for (topic of topics(); track topic.id) {
        <option [value]="topic.id" [selected]="topic.id === filters().topicId">
          {{ topic.number }}. {{ topic.title }}
        </option>
      }
    </select>
    <select class="field" aria-label="Tipo" (change)="set({ type: $any($event.target).value })">
      <option value="">Todos los tipos</option>
      <option value="THEORETICAL">Teóricas</option>
      <option value="PRACTICAL">Prácticas</option>
    </select>
    <select
      class="field"
      aria-label="Dificultad"
      (change)="set({ difficulty: $any($event.target).value })"
    >
      <option value="">Toda dificultad</option>
      <option value="EASY">Fácil</option>
      <option value="MEDIUM">Media</option>
      <option value="HARD">Difícil</option>
    </select>
  `,
  host: { class: 'grid grid-cols-2 gap-2.5 lg:grid-cols-[3fr_3fr_2fr_2fr]' },
})
export class QuestionFilters {
  readonly topics = input.required<readonly { id: string; number: number; title: string }[]>();
  readonly placeholder = input.required<string>();
  readonly filters = model.required<typeof NO_FILTERS>();
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.searchTimer));
  }

  protected set(changes: Partial<typeof NO_FILTERS>): void {
    this.filters.update((filters) => ({ ...filters, ...changes }));
  }

  protected searchFor(text: string): void {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.set({ search: text.trim() }), SEARCH_DELAY_MS);
  }
}
