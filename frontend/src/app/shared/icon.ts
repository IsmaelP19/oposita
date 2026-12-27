import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Outline icons on a 24px grid. */
const ICONS = {
  home: 'M3 10.5 12 3l9 7.500V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  book: 'M12 6.500C10 5 7 4.500 3 4.500v14c4 0 7 .500 9 2 2-1.500 5-2 9-2v-14c-4 0-7 .500-9 2M12 6.500v14',
  practice: 'M12 3 2.500 8 12 13l9.500-5zM2.500 12.500 12 17.500l9.500-5M2.500 17 12 22l9.500-5',
  exam: 'M9 2h6M12 14V9.500M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16',
  review: 'M3 12a9 9 0 1 0 3-6.700L3 8M3 3v5h5',
  stats: 'M4 20V11M10 20V4M16 20v-7M21 20H3',
  settings:
    'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5M9 19.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5',
  admin:
    'M4 6c0-1.700 3.600-3 8-3s8 1.300 8 3-3.600 3-8 3-8-1.300-8-3M4 6v12c0 1.700 3.600 3 8 3s8-1.300 8-3V6M4 12c0 1.700 3.600 3 8 3s8-1.300 8-3',
  bookmark: 'M6 3h12v18l-6-4.500L6 21z',
  cards:
    'M8 3h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1M4 7v13a1 1 0 0 0 1 1h12M11 8h5M11 12h3',
  check: 'm5 12.500 4.500 4.500L19 7.500',
  close: 'M6 6l12 12M18 6 6 18',
  back: 'm15 5-7 7 7 7',
  next: 'm9 5 7 7-7 7',
  sheet: 'M4 5h2M10 5h10M4 12h2M10 12h10M4 19h2M10 19h10',
  upload: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4',
  plus: 'M12 5v14M5 12h14',
  edit: 'M4 20h4L19.500 8.500l-4-4L4 16zM13 7l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20 20l-4-4',
  alert: 'M12 8v5M12 16.500v.01M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20',
  help: 'M9.500 9.500a2.500 2.500 0 1 1 3.700 2.200c-.800.450-1.200 1-1.200 1.800M12 16.500v.01M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20',
  shuffle:
    'M3 7h3c5 0 7 10 12 10h3M3 17h3c1.800 0 3.200-1.300 4.400-3M13.500 10C14.700 8.300 16.100 7 18 7h3M18 4l3 3-3 3M18 14l3 3-3 3',
  moon: 'M21 12.800A9 9 0 1 1 11.200 3 7 7 0 0 0 21 12.800',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8M12 2v2M12 20v2M2 12h2M20 12h2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400',
  logout: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9',
} as const;

export type IconName = keyof typeof ICONS;

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      viewBox="0 0 24 24"
      class="size-full"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      [attr.fill]="filled() ? 'currentColor' : 'none'"
    >
      <path [attr.d]="path()" />
    </svg>
  `,
  host: { class: 'inline-block size-5 shrink-0' },
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly filled = input(false);
  protected readonly path = computed(() => ICONS[this.name()]);
}
