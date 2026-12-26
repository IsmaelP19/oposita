import { PageHarness, study } from '../../testing/page-harness';
import { ExamPage } from './exam.page';

const STUDY = '/api/oppositions/o1/study';

describe('ExamPage', () => {
  it('shows the official rules and starts the exam', async () => {
    const page = new PageHarness(ExamPage);
    await page.respond(STUDY, study());
    expect(page.text).toContain('Sin límite');
    expect(page.text).toContain('5 de 10');
    await page.click('Empezar simulacro');
    expect(await page.startedTest()).toEqual({
      oppositionId: 'o1',
      mode: 'EXAM',
      examConfigurationId: 'e1',
    });
  });

  it('says what is missing instead of starting an incomplete exam', async () => {
    const page = new PageHarness(ExamPage);
    await page.respond(STUDY, study({ availableByType: { THEORETICAL: 40, PRACTICAL: 4 } }));
    expect(page.text).toContain('hay 4 de 10');
    expect(page.button('Empezar simulacro').disabled).toBe(true);
  });
});
