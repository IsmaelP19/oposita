import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';

export interface ChartPoint {
  label: string;
  value: number;
  /** Value as text, with its unit. */
  display: string;
  detail: string;
}

const HEIGHT = 190;
const MARGIN = { top: 18, right: 14, bottom: 26, left: 34 };

/** Single-series line over time, with a readout on hover, touch and arrow keys. */
@Component({
  selector: 'app-line-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="relative rounded-lg"
      tabindex="0"
      role="group"
      [attr.aria-label]="label() + '. Usa las flechas para recorrer los valores.'"
      (pointermove)="point($event)"
      (pointerdown)="point($event)"
      (pointerleave)="active.set(null)"
      (blur)="active.set(null)"
      (keydown.arrowleft)="step(-1, $event)"
      (keydown.arrowright)="step(1, $event)"
    >
      @if (width() > 0) {
        <svg [attr.width]="width()" [attr.height]="height" class="block" aria-hidden="true">
          @for (tick of ticks(); track tick) {
            <line
              class="stroke-line"
              [attr.x1]="margin.left"
              [attr.x2]="width() - margin.right"
              [attr.y1]="y(tick)"
              [attr.y2]="y(tick)"
            />
            <text
              class="tabular fill-muted text-xs"
              text-anchor="end"
              dominant-baseline="middle"
              [attr.x]="margin.left - 8"
              [attr.y]="y(tick)"
            >
              {{ tick }}
            </text>
          }
          @if (threshold(); as line) {
            <line
              class="stroke-muted"
              stroke-dasharray="4 4"
              [attr.x1]="margin.left"
              [attr.x2]="width() - margin.right"
              [attr.y1]="y(line.value)"
              [attr.y2]="y(line.value)"
            />
            <text
              class="fill-muted text-xs"
              text-anchor="end"
              [attr.x]="width() - margin.right"
              [attr.y]="y(line.value) - 6"
            >
              {{ line.label }}
            </text>
          }
          @if (active() !== null) {
            <line
              class="stroke-control"
              [attr.x1]="x(active()!)"
              [attr.x2]="x(active()!)"
              [attr.y1]="margin.top"
              [attr.y2]="height - margin.bottom"
            />
          }
          <polyline
            class="fill-none stroke-brand"
            stroke-width="2"
            stroke-linejoin="round"
            stroke-linecap="round"
            [attr.points]="path()"
          />
          @for (item of points(); track $index) {
            @if (points().length <= 20 || $index === active() || $last) {
              <circle
                class="fill-brand stroke-surface"
                stroke-width="2"
                [attr.cx]="x($index)"
                [attr.cy]="y(item.value)"
                [attr.r]="$index === active() ? 6 : 4.5"
              />
            }
          }
          <text class="fill-muted text-xs" [attr.x]="margin.left" [attr.y]="height - 6">
            {{ points()[0].label }}
          </text>
          @if (points().length > 1) {
            <text
              class="fill-muted text-xs"
              text-anchor="end"
              [attr.x]="width() - margin.right"
              [attr.y]="height - 6"
            >
              {{ points()[points().length - 1].label }}
            </text>
          }
        </svg>
      }
      @if (current(); as item) {
        <div
          class="pointer-events-none absolute top-0 rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-md"
          aria-live="polite"
          [style.left.px]="tooltipLeft()"
          [style.width.px]="tooltipWidth"
        >
          <p class="font-bold">{{ item.display }}</p>
          <p class="text-xs text-muted">{{ item.label }}</p>
          <p class="text-xs text-muted">{{ item.detail }}</p>
        </div>
      }
    </div>
    <details class="mt-1 text-sm">
      <summary class="inline-block py-1.5 text-muted underline">Ver como tabla</summary>
      <div class="max-h-60 overflow-auto">
        <table class="mt-1 w-full text-left">
          <tbody class="divide-y divide-line">
            @for (item of points(); track $index) {
              <tr>
                <th scope="row" class="py-1.5 pr-3 font-normal text-muted">{{ item.label }}</th>
                <td class="tabular py-1.5 pr-3 font-semibold">{{ item.display }}</td>
                <td class="py-1.5 text-muted">{{ item.detail }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </details>
  `,
  host: { class: 'block' },
})
export class LineChart {
  readonly label = input.required<string>();
  /** In chronological order. Must not be empty. */
  readonly points = input.required<ChartPoint[]>();
  readonly max = input.required<number>();
  readonly threshold = input<{ value: number; label: string }>();

  protected readonly height = HEIGHT;
  protected readonly margin = MARGIN;
  protected readonly tooltipWidth = 150;
  protected readonly width = signal(0);
  protected readonly active = signal<number | null>(null);

  protected readonly ticks = computed(() => [0, this.max() / 2, this.max()]);
  protected readonly path = computed(() =>
    this.points()
      .map((item, index) => `${this.x(index)},${this.y(item.value)}`)
      .join(' '),
  );
  protected readonly current = computed(() => {
    const active = this.active();
    return active === null ? null : this.points()[active];
  });
  protected readonly tooltipLeft = computed(() => {
    const x = this.x(this.active() ?? 0);
    // Beside the crosshair, on the side with room.
    return x + this.tooltipWidth + 12 < this.width() ? x + 12 : x - this.tooltipWidth - 12;
  });

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const observer = new ResizeObserver(([entry]) => this.width.set(entry.contentRect.width));
    observer.observe(element);
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }

  protected x(index: number): number {
    const inner = this.width() - MARGIN.left - MARGIN.right;
    const count = this.points().length;
    return MARGIN.left + (count === 1 ? inner / 2 : (inner * index) / (count - 1));
  }

  protected y(value: number): number {
    return HEIGHT - MARGIN.bottom - ((HEIGHT - MARGIN.top - MARGIN.bottom) * value) / this.max();
  }

  protected point(event: PointerEvent): void {
    const { left } = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const inner = this.width() - MARGIN.left - MARGIN.right;
    const ratio = (event.clientX - left - MARGIN.left) / inner;
    const last = this.points().length - 1;
    this.active.set(Math.min(last, Math.max(0, Math.round(ratio * last))));
  }

  protected step(direction: number, event: Event): void {
    event.preventDefault();
    const last = this.points().length - 1;
    const from = this.active() ?? (direction > 0 ? -1 : last + 1);
    this.active.set(Math.min(last, Math.max(0, from + direction)));
  }
}
