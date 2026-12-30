import { PageHarness, study } from '../../testing/page-harness';
import { PracticePage } from './practice.page';

const STUDY = '/api/oppositions/o1/study';

describe('PracticePage', () => {
  it('starts a test of the topic it was opened with, up to what there is', async () => {
    const page = new PageHarness(PracticePage, { tema: 't2' });
    await page.respond(STUDY, study());
    await page.settle();
    expect(page.text).toContain('3 preguntas de 1 tema (todas las disponibles)');
    await page.click('Empezar');
    expect(await page.startedTest()).toEqual({
      oppositionId: 'o1',
      mode: 'TOPICS',
      topicIds: ['t2'],
      questionCount: 3,
      randomOrder: true,
      onlyNew: false,
      fromMemory: false,
    });
  });

  it('cannot start without topics, nor choose one that has no questions', async () => {
    const page = new PageHarness(PracticePage);
    await page.respond(STUDY, study());
    expect(page.button('Empezar').disabled).toBe(true);
    await page.click('Elegir todos');
    expect(page.text).toContain('15 preguntas de 2 temas');
  });

  it('starts a whole practical case', async () => {
    const cases = [{ name: 'Caída', source: null, questionCount: 8, newCount: 8, failedCount: 0 }];
    const page = new PageHarness(PracticePage, { ver: 'supuestos' });
    await page.respond(STUDY, study({ cases: cases as never }));
    await page.settle();
    page.element.querySelector<HTMLInputElement>('input[type=radio]')!.click();
    await page.settle();
    await page.click('Empezar');
    expect(await page.startedTest()).toEqual({
      oppositionId: 'o1',
      mode: 'CASE',
      caseName: 'Caída',
      fromMemory: false,
    });
  });
});
