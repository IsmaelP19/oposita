import type { ListedCard } from '../../core/models';
import { PageHarness } from '../../testing/page-harness';
import { AllCardsPage } from './all-cards.page';

const card = (n: number, data: Partial<ListedCard> = {}): ListedCard => ({
  id: `c${n}`,
  topicId: `t${n}`,
  topicNumber: n,
  topicTitle: 'Redes',
  front: `Pregunta ${n}`,
  back: `Dirección ${n}`,
  source: 'RFC',
  reported: false,
  state: 'NEW',
  ...data,
});

async function open(inputs = {}) {
  const page = new PageHarness(AllCardsPage, inputs);
  await page.respond('/api/oppositions/o1/cards/all', [
    card(1),
    card(2, { state: 'DUE', reported: true }),
  ]);
  return page;
}

async function change(page: PageHarness<AllCardsPage>, label: string, value: string) {
  const field = page.element.querySelector<HTMLInputElement>(`[aria-label="${label}"]`)!;
  field.value = value;
  field.dispatchEvent(new Event(field.type === 'search' ? 'input' : 'change'));
  await page.settle();
}

describe('AllCardsPage', () => {
  it('shows each answer when asked for', async () => {
    const page = await open();
    expect(page.text).toContain('2 tarjetas');
    expect(page.text).not.toContain('Dirección 1');
    await page.click('Ver respuesta');
    expect(page.text).toContain('Dirección 1');
    expect(page.text).not.toContain('Dirección 2');
  });

  it('searches without accents, also in the answers', async () => {
    const page = await open();
    await change(page, 'Buscar tarjetas', 'direccion 2');
    expect(page.text).toContain('Pregunta 2');
    expect(page.text).not.toContain('Pregunta 1');
  });

  it('filters by topic and by state', async () => {
    const page = await open({ tema: 't1' });
    expect(page.text).not.toContain('Pregunta 2');
    await change(page, 'Tema', '');
    await change(page, 'Estado', 'REPORTED');
    expect(page.text).toContain('Pregunta 2');
    expect(page.text).toContain('1 tarjeta');
    expect(page.text).not.toContain('Pregunta 1');
  });
});
