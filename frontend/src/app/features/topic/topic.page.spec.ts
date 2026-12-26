import type { DocumentReading, TopicReading } from '../../core/models';
import { PageHarness, topic } from '../../testing/page-harness';
import { ReadingPage } from './reading.page';
import { TopicPage } from './topic.page';

const TOPIC: TopicReading = {
  id: 't2',
  number: 2,
  title: 'Redes',
  points: ['IPv4', 'Subredes'],
  summary: '## IPv4\n\nTiene **32 bits**.',
  documents: [{ id: 'd1', fileName: 'redes.pdf', pageCount: 4, wordCount: 900 }],
  progress: topic(2),
  previous: { id: 't1', number: 1, title: 'Hardware' },
  next: null,
};

describe('TopicPage', () => {
  it('has the material, the summary and a test', async () => {
    const page = new PageHarness(TopicPage, { id: 't2' });
    await page.respond('/api/topics/t2', TOPIC);
    expect(page.element.querySelector('.reading strong')?.textContent).toBe('32 bits');
    expect(page.element.querySelector('a[href="/documentos/d1"]')?.textContent).toContain(
      '4 páginas',
    );
    expect(page.element.querySelector('a[href="/temas/t1"]')).not.toBeNull();
    await page.click('Hacer un test corto');
    expect(await page.startedTest()).toMatchObject({ mode: 'TOPICS', topicIds: ['t2'] });
  });

  it('says so when there is nothing to read', async () => {
    const page = new PageHarness(TopicPage, { id: 't2' });
    await page.respond('/api/topics/t2', { ...TOPIC, summary: null, documents: [] });
    expect(page.text).toContain('todavía no tiene nada que leer');
  });
});

describe('ReadingPage', () => {
  it('opens at the page of the question', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const page = new PageHarness(ReadingPage, { id: 'd1', pagina: '3' });
    const document: DocumentReading = {
      id: 'd1',
      fileName: 'redes.pdf',
      topic: { id: 't2', number: 2, title: 'Redes' },
      pages: [
        { page: 1, markdown: 'Una' },
        { page: 3, markdown: 'Tres' },
      ],
    };
    await page.respond('/api/documents/d1', document);
    expect(scroll).toHaveBeenCalled();
    expect((scroll.mock.contexts[0] as HTMLElement).textContent).toContain('Tres');
  });
});
