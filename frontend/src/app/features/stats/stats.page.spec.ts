import type { MistakeReason, Statistics } from '../../core/models';
import { PageHarness } from '../../testing/page-harness';
import { StatsPage } from './stats.page';

async function open(mistakes: Record<MistakeReason, number>) {
  const page = new PageHarness(StatsPage);
  for (const request of page.http.match(() => true)) {
    request.flush(
      request.request.url.endsWith('/statistics')
        ? ({
            totals: { correctAnswers: 5, wrongAnswers: 4, blankAnswers: 0 },
            topics: [],
            weakTopics: [],
            daily: [],
            exams: [],
            mistakes,
          } as unknown as Statistics)
        : { items: [], page: 1, pageSize: 10, total: 0 },
    );
  }
  await page.settle();
  return page;
}

describe('StatsPage', () => {
  it('starts with the most frequent reason and says what to do', async () => {
    const { text } = await open({ UNKNOWN: 1, MISREAD: 3, CONFUSED: 0 });
    expect(text).toContain('3 de 4 fallos');
    expect(text.indexOf('Leí mal')).toBeLessThan(text.indexOf('No lo sabía'));
    expect(text).toContain('Ir a los temas');
    expect(text).not.toContain('Confundí conceptos');
  });

  it('explains how to get them when there are none', async () => {
    const { text } = await open({ UNKNOWN: 0, MISREAD: 0, CONFUSED: 0 });
    expect(text).toContain('indica el motivo debajo de la respuesta');
  });
});
