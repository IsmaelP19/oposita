import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <img src="favicon.svg" alt="" width="36" height="36" class="size-9" />
    <span class="font-display text-xl font-bold tracking-tight">Oposita</span>
  `,
  host: { class: 'inline-flex items-center gap-2.5' },
})
export class Logo {}
