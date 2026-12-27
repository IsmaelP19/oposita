import { PageHarness } from '../../testing/page-harness';
import { CopySection } from './copy-section';

const COPY = {
  format: 'oposita-copia',
  version: 1,
  exportedAt: '2026-12-27T10:00:00.000Z',
  bank: [{ questions: [{}, {}] }],
  progress: [{ sessions: [{}] }],
};

describe('CopySection', () => {
  const download = vi.fn();

  beforeEach(() => {
    download.mockClear();
    HTMLAnchorElement.prototype.click = download;
    URL.createObjectURL = () => 'blob:copy';
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function (value?: string) {
      this.returnValue = value ?? '';
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  });

  async function choose(
    page: PageHarness<CopySection>,
    content: string,
    label = 'Archivo de la copia',
  ) {
    const input = page.element.querySelector<HTMLInputElement>(`input[aria-label='${label}']`)!;
    Object.defineProperty(input, 'files', {
      configurable: true,
      value: [{ text: () => Promise.resolve(content) }],
    });
    input.dispatchEvent(new Event('change'));
    await page.settle();
  }

  it('saves what there is before restoring', async () => {
    const page = new PageHarness(CopySection);
    await choose(page, JSON.stringify(COPY));
    expect(page.text).toContain('2 preguntas y 1 test.');
    await page.click('Restaurar');

    page.http.expectNone({ method: 'POST', url: '/api/copy' });
    page.http.expectOne({ method: 'GET', url: '/api/copy' }).flush('{}');
    await page.settle();
    expect(download).toHaveBeenCalledOnce();
    const { request } = page.http.expectOne({ method: 'POST', url: '/api/copy' });
    expect(request.body).toEqual(COPY);
  });

  it('does not restore if the current data cannot be saved', async () => {
    const page = new PageHarness(CopySection);
    await choose(page, JSON.stringify(COPY));
    await page.click('Restaurar');
    page.http
      .expectOne({ method: 'GET', url: '/api/copy' })
      .flush('', { status: 500, statusText: 'Error' });
    await page.settle();
    page.http.expectNone({ method: 'POST', url: '/api/copy' });
  });

  it('saves what there is before merging, without asking', async () => {
    const page = new PageHarness(CopySection);
    await choose(page, JSON.stringify(COPY), 'Archivo del iPhone o del iPad');
    expect(page.element.querySelector('dialog[open]')).toBeNull();
    page.http.expectNone({ method: 'POST', url: '/api/copy/merge' });
    page.http.expectOne({ method: 'GET', url: '/api/copy' }).flush('{}');
    await page.settle();
    expect(download).toHaveBeenCalledOnce();
    const merge = page.http.expectOne({ method: 'POST', url: '/api/copy/merge' });
    expect(merge.request.body).toEqual(COPY);
    page.http.expectNone({ method: 'POST', url: '/api/copy' });
  });

  it('rejects other files without asking', async () => {
    const page = new PageHarness(CopySection);
    for (const content of ['not json', '{"format":"other"}', 'null']) {
      await choose(page, content);
      expect(page.element.querySelector('dialog[open]')).toBeNull();
    }
  });
});
