import { PageHarness } from '../../testing/page-harness';
import { ReportQuestion } from './report-question';

const URL = '/api/questions/q1/report';

describe('ReportQuestion', () => {
  it('sends what is wrong', async () => {
    const page = new PageHarness(ReportQuestion, { questionId: 'q1', reported: false }, false);
    await page.click('Está mal');
    page.element.querySelector('textarea')!.value = 'Es la B';
    await page.click('Guardar aviso');
    const sent = page.http.expectOne(URL);
    expect([sent.request.method, sent.request.body]).toEqual(['PUT', { note: 'Es la B' }]);
    sent.flush(null);
    await page.settle();
    expect(page.text).toContain('Has avisado de que está mal');
  });

  it('shows a report made before, and withdraws it', async () => {
    const page = new PageHarness(ReportQuestion, { questionId: 'q1', reported: true }, false);
    expect(page.text).toContain('Has avisado de que está mal');
    await page.click('Quitar el aviso');
    const sent = page.http.expectOne(URL);
    expect(sent.request.method).toBe('DELETE');
    sent.flush(null);
    await page.settle();
    expect(page.button('Está mal')).toBeTruthy();
  });

  it('keeps the note when it cannot be saved', async () => {
    const page = new PageHarness(ReportQuestion, { questionId: 'q1', reported: false }, false);
    await page.click('Está mal');
    page.element.querySelector('textarea')!.value = 'Es la B';
    await page.click('Guardar aviso');
    page.http.expectOne(URL).flush(null, { status: 500, statusText: 'Error' });
    await page.settle();
    expect(page.element.querySelector('textarea')?.value).toBe('Es la B');
  });
});
