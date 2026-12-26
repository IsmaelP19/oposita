import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Marked } from 'marked';

const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

/** HTML inside the text is shown as text, and images, by their description. */
const marked = new Marked({
  async: false,
  renderer: {
    html: ({ text }) => escape(text),
    image: ({ text }) => escape(text),
    link({ href, tokens }) {
      const text = this.parser.parseInline(tokens);
      // Links between parts of a converted document lead nowhere.
      return /^https?:/i.test(href)
        ? `<a href="${escape(href)}" target="_blank" rel="noopener noreferrer">${text}</a>`
        : text;
    },
  },
});

/** Study text. Angular sanitizes the result, so it cannot run anything. */
@Component({
  selector: 'app-markdown',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="reading" [innerHTML]="html()"></div>`,
  host: { class: 'block' },
})
export class Markdown {
  readonly text = input.required<string>();
  protected readonly html = computed(() => marked.parse(this.text()) as string);
}
