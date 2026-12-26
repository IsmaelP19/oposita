import { TestBed } from '@angular/core/testing';
import { Markdown } from './markdown';

function render(text: string): HTMLElement {
  const fixture = TestBed.createComponent(Markdown);
  fixture.componentRef.setInput('text', text);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('Markdown', () => {
  it('shows headings, lists, tables and links', () => {
    const page = render(
      '## Redes\n\n- **IP**\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n[RFC](https://example.org/a)',
    );
    expect(page.querySelector('h2')?.textContent).toBe('Redes');
    expect(page.querySelector('li strong')?.textContent).toBe('IP');
    expect(page.querySelectorAll('td')).toHaveLength(2);
    expect(page.querySelector('a')?.getAttribute('href')).toBe('https://example.org/a');
  });

  it('runs nothing and loads nothing that comes in the text', () => {
    const page = render(
      '<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n![plano](https://example.org/x.png)\n\n[clic](javascript:alert(1))',
    );
    expect(page.querySelector('script, img, a')).toBeNull();
    expect(page.textContent).toContain('plano');
    expect(page.textContent).toContain('clic');
  });
});
