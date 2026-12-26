import { TestBed } from '@angular/core/testing';
import { ThemeToggle } from './theme-toggle';

describe('ThemeToggle', () => {
  const root = document.documentElement;
  let systemDark: boolean;

  beforeEach(() => {
    localStorage.clear();
    systemDark = false;
    window.matchMedia = () =>
      ({ matches: systemDark, addEventListener: () => undefined }) as unknown as MediaQueryList;
  });
  afterEach(() => localStorage.clear());

  async function render() {
    const fixture = TestBed.createComponent(ThemeToggle);
    await fixture.whenStable();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    return {
      button,
      click: async () => {
        button.click();
        await fixture.whenStable();
      },
    };
  }

  it('switches to dark and back, and remembers the choice', async () => {
    const { button, click } = await render();
    expect(root.dataset['theme']).toBe('light');
    expect(button.getAttribute('aria-label')).toBe('Cambiar a modo oscuro');

    await click();
    expect(root.dataset['theme']).toBe('dark');
    expect(localStorage.getItem('oposita.theme')).toBe('dark');
    expect(button.getAttribute('aria-label')).toBe('Cambiar a modo claro');

    await click();
    expect(root.dataset['theme']).toBe('light');
    expect(localStorage.getItem('oposita.theme')).toBe('light');
  });

  it('switches to light on the first press when the system is dark', async () => {
    systemDark = true;
    const { click } = await render();
    expect(root.dataset['theme']).toBe('dark');
    await click();
    expect(root.dataset['theme']).toBe('light');
  });
});
