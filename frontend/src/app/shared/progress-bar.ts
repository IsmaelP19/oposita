import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-progress-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="h-2 overflow-hidden rounded-full bg-raised"
      role="progressbar"
      aria-valuemin="0"
      aria-valuemax="100"
      [attr.aria-valuenow]="width()"
      [attr.aria-label]="label()"
    >
      <div
        class="h-full rounded-full bg-brand transition-[width] duration-300"
        [style.width.%]="width()"
      ></div>
    </div>
  `,
  host: { class: 'block' },
})
export class ProgressBar {
  readonly value = input.required<number>();
  readonly max = input.required<number>();
  readonly label = input.required<string>();
  protected readonly width = computed(() =>
    this.max() === 0 ? 0 : Math.round((this.value() / this.max()) * 100),
  );
}
