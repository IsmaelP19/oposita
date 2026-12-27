import type { StudyCard } from '../../core/models';
import { PageHarness } from '../../testing/page-harness';
import { DeckPage } from './deck.page';

const card = (n: number): StudyCard => ({
  id: `c${n}`,
  topicNumber: n,
  topicTitle: 'Redes',
  front: `Pregunta ${n}`,
  back: `Dato ${n}`,
  source: 'RFC',
  reported: false,
  isNew: true,
});

async function open(cards: StudyCard[], inputs = {}, query = '') {
  const page = new PageHarness(DeckPage, inputs);
  await page.respond(`/api/oppositions/o1/cards/study${query}`, cards);
  return page;
}

async function answer(page: PageHarness<DeckPage>, id: string, known: boolean) {
  await page.click('Ver la respuesta');
  await page.click(known ? 'La sabía' : 'No la sabía');
  const sent = page.http.expectOne(`/api/cards/${id}/answers`);
  expect(sent.request.body).toEqual({ known });
  sent.flush(null);
  await page.settle();
}

describe('DeckPage', () => {
  beforeAll(() => {
    window.scrollTo = () => undefined;
  });

  it('hides the answer until asked for, and repeats what was not known', async () => {
    const page = await open([card(1), card(2)]);
    expect(page.text).toContain('Pregunta 1');
    expect(page.text).not.toContain('Dato 1');
    await answer(page, 'c1', false);
    expect(page.text).toContain('Pregunta 2');
    expect(page.text).toContain('0 de 2');
    await answer(page, 'c2', true);
    expect(page.text).toContain('Pregunta 1');
    expect(page.text).not.toContain('Dato 1');
    await answer(page, 'c1', true);
    await page.respond('/api/oppositions/o1/cards', { due: 3, fresh: 0 });
    expect(page.text).toContain('2 tarjetas: sabías 1.');
    expect(page.text).toContain('Para hoy te quedan 3 por repasar.');
  });

  it('asks for as many as chosen, of one topic', async () => {
    const page = await open([], { tema: 't1', cuantas: '10' }, '?topicId=t1&limit=10');
    expect(page.text).toContain('No hay tarjetas que ver');
  });

  it('keeps the card if the answer cannot be saved', async () => {
    const page = await open([card(1)]);
    await page.click('Ver la respuesta');
    await page.click('La sabía');
    page.http.expectOne('/api/cards/c1/answers').flush(null, { status: 500, statusText: 'Error' });
    await page.settle();
    expect(page.text).toContain('Dato 1');
  });

  it('works with the keyboard', async () => {
    const page = await open([card(1)]);
    const press = async (key: string) => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key }));
      await page.settle();
    };
    await press('2');
    await press(' ');
    expect(page.text).toContain('Dato 1');
    await press('2');
    expect(page.http.expectOne('/api/cards/c1/answers').request.body).toEqual({ known: true });
  });
});
