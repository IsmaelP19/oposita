import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ThemeService } from '../core/theme.service';
import { Icon } from './icon';

/** Switches between light and dark. The icon shows the theme it changes to. */
@Component({
  selector: 'app-theme-toggle',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="btn-icon"
      [attr.aria-label]="label()"
      [title]="label()"
      (click)="theme.toggle()"
    >
      <app-icon [name]="theme.dark() ? 'sun' : 'moon'" class="size-6" />
    </button>
  `,
  host: { class: 'inline-flex shrink-0' },
})
export class ThemeToggle {
  protected readonly theme = inject(ThemeService);
  protected label(): string {
    return this.theme.dark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
  }
}
