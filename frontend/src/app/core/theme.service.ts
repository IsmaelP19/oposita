import { computed, DOCUMENT, effect, inject, Injectable, signal } from '@angular/core';
import { platform } from './platform';

export type Theme = 'system' | 'light' | 'dark';

/** Also read by public/theme.js before the app starts. */
const STORAGE_KEY = 'oposita.theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly systemDark = matchMedia('(prefers-color-scheme: dark)');
  private readonly prefersDark = signal(this.systemDark.matches);

  readonly theme = signal<Theme>(this.stored());
  /** The theme on screen, once "system" is resolved. */
  readonly dark = computed(
    () => this.theme() === 'dark' || (this.theme() === 'system' && this.prefersDark()),
  );

  constructor() {
    this.systemDark.addEventListener('change', (event) => this.prefersDark.set(event.matches));
    effect(() => platform.showTheme(this.theme()));
    effect(() => {
      const dark = this.dark();
      this.document.documentElement.dataset['theme'] = dark ? 'dark' : 'light';
      this.document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', dark ? '#12101c' : '#f6f5fa');
    });
  }

  set(theme: Theme): void {
    this.theme.set(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Storage can be blocked. The choice then lasts until the app closes.
    }
  }

  toggle(): void {
    this.set(this.dark() ? 'light' : 'dark');
  }

  private stored(): Theme {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      if (value === 'light' || value === 'dark') return value;
    } catch {
      // Same as above.
    }
    return 'system';
  }
}
