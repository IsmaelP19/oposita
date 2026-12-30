import { PageHarness, study } from '../../testing/page-harness';
import { ReviewPage } from './review.page';

const list = (filter: string) => `/api/oppositions/o1/my-questions?filter=${filter}&page=1`;
const ITEM = {
  id: 'q1',
  topicNumber: 8,
  topicTitle: 'Redes',
  statement: '¿Cuántos bits tiene IPv4?',
  status: 'FAILED',
  correctCount: 1,
  wrongCount: 2,
  blankCount: 0,
  level: 1,
  dueOn: '2027-01-02',
  bookmarked: false,
};

async function open(total: number): Promise<PageHarness<ReviewPage>> {
  const page = new PageHarness(ReviewPage);
  page.http.expectOne('/api/oppositions/o1/study').flush(study());
  await page.respond(list('DUE'), { items: total ? [ITEM] : [], total, page: 1, pageSize: 20 });
  return page;
}

describe('ReviewPage', () => {
  it('reviews in batches what is due', async () => {
    const page = await open(25);
    await page.click('Repasar 20 de 25 preguntas');
    expect(await page.startedTest()).toEqual({
      oppositionId: 'o1',
      mode: 'REVIEW',
      questionCount: 20,
      fromMemory: false,
    });
  });

  it('says so when nothing is due', async () => {
    expect((await open(0)).text).toContain('Hoy no te toca repasar nada');
  });

  it('shows the failed questions with their next day, without a test', async () => {
    const page = await open(0);
    await page.click('Errores');
    await page.respond(list('FAILED'), { items: [ITEM], total: 1, page: 1, pageSize: 20 });
    expect(page.text).toContain('Repaso 1/3');
    expect(page.text).toContain('Vuelve el 2');
    expect(() => page.button('Hacer un test con 1 pregunta')).toThrow();
  });
});
