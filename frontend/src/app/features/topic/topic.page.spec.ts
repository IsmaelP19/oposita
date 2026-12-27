import type { DocumentReading, TopicReading } from '../../core/models';
import { PageHarness, study, topic } from '../../testing/page-harness';
import { ReadingPage } from './reading.page';
import { TopicPage } from './topic.page';
import { TopicsPage } from './topics.page';

const TOPIC: TopicReading = {
  id: 't2',
  number: 2,
  title: 'Redes',
  points: ['IPv4', 'Subredes'],
  summary:
    '## IPv4\n\nTiene **32 bits**.\n\n## Para ampliar\n\n- [RFC 791](https://example.org/791)\n\n*Escrito con IA.*',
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
    const links = page.element.querySelector('#enlaces')!;
    expect(links.querySelector('a')?.href).toBe('https://example.org/791');
    expect(page.element.querySelector('#resumen')?.textContent).toContain('Escrito con IA');
    expect(page.element.querySelector('#resumen')?.textContent).not.toContain('RFC 791');
    await page.click('Hacer un test corto');
    expect(await page.startedTest()).toMatchObject({ mode: 'TOPICS', topicIds: ['t2'] });
  });

  it('has its cards, and studies only those', async () => {
    const page = new PageHarness(TopicPage, { id: 't2' });
    const card = { topicNumber: 2, topicTitle: 'Redes', source: null, reported: false };
    await page.respond('/api/topics/t2', TOPIC);
    await page.respond('/api/oppositions/o1/cards/all', [
      { ...card, id: 'c1', topicId: 't1', front: 'Ajena', back: 'No', state: 'NEW' },
      { ...card, id: 'c2', topicId: 't2', front: 'Puerto de DNS', back: '53', state: 'DUE' },
    ]);
    expect(page.text).toContain('Puerto de DNS');
    expect(page.text).not.toContain('Ajena');
    await page.click('Ver respuesta');
    expect(page.element.querySelector('#tarjetas')?.textContent).toContain('53');
    expect(
      page.element.querySelector('a[href="/tarjetas/estudiar?tema=t2&cuantas=20&desde=tema"]'),
    ).not.toBeNull();
  });

  it('says so when there is nothing to read', async () => {
    const page = new PageHarness(TopicPage, { id: 't2' });
    await page.respond('/api/topics/t2', { ...TOPIC, summary: null, documents: [] });
    expect(page.text).toContain('todavía no tiene nada que leer');
  });
});

describe('TopicsPage', () => {
  it('lists the topics, and finds them without accents', async () => {
    const page = new PageHarness(TopicsPage);
    await page.respond(
      '/api/oppositions/o1/study',
      study({
        topics: [
          { ...topic(1), title: 'Hardware' },
          { ...topic(2), title: 'Conmutación', description: 'VLAN' },
        ],
      }),
    );
    await page.respond('/api/oppositions/o1/cards', {
      topics: [{ id: 't2', number: 2, title: 'Conmutación', total: 5 }],
    });
    expect(page.element.querySelectorAll('ol a')).toHaveLength(2);
    expect(page.element.querySelector('a[href="/temas/t2"]')?.textContent).toContain('5 tarjetas');
    const search = page.element.querySelector('input')!;
    for (const text of ['conmutacion', 'vlan']) {
      search.value = text;
      search.dispatchEvent(new Event('input'));
      await page.settle();
      expect(page.element.querySelectorAll('ol a')).toHaveLength(1);
      expect(page.text).toContain('Conmutación');
    }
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
