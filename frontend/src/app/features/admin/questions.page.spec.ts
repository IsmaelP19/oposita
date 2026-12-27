import { TestBed } from '@angular/core/testing';
import { PageHarness } from '../../testing/page-harness';
import { OppositionStore } from './opposition.store';
import { QuestionsPage } from './questions.page';

const QUESTION = {
  externalId: 'X-1',
  topic: { id: 't1', number: 1, title: 'Uno' },
  type: 'THEORETICAL',
  difficulty: 'EASY',
  statement: 'Enunciado',
  options: ['a', 'b', 'c'],
  correctOptionIndex: 0,
  isActive: true,
  reports: [],
};
const LIST = {
  items: [
    { ...QUESTION, id: 'q1' },
    { ...QUESTION, id: 'q2' },
  ],
  total: 45,
  page: 1,
  pageSize: 20,
};
const list = '/api/admin/questions?oppositionId=o1&page=1';

describe('QuestionsPage', () => {
  async function open(reportedCount = 0) {
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function (value?: string) {
      this.returnValue = value ?? '';
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
    TestBed.configureTestingModule({ providers: [OppositionStore] });
    const page = new PageHarness(QuestionsPage);
    TestBed.inject(OppositionStore).id.set('o1');
    await page.settle();
    page.http.expectOne('/api/admin/oppositions/o1').flush({ id: 'o1', topics: [], reportedCount });
    await page.respond(list, LIST);
    return page;
  }

  it('deletes the chosen questions only after confirming', async () => {
    const page = await open();
    await page.click('Seleccionar');
    expect(page.button('Eliminar 0 preguntas').disabled).toBe(true);
    page.element.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    await page.settle();

    await page.click('Eliminar 1 pregunta');
    page.http.expectNone('/api/admin/questions/delete');
    await page.click('Eliminar');
    const { request } = page.http.expectOne('/api/admin/questions/delete');
    expect(request.body).toEqual({ oppositionId: 'o1', ids: ['q1'] });
  });

  it('leads to the questions with a report', async () => {
    const page = await open(2);
    expect(page.text).toContain('2 preguntas con un aviso');
    const link = [...page.element.querySelectorAll('a')].find(
      (item) => item.textContent.trim() === 'Revisar',
    );
    expect(link?.getAttribute('href')).toBe('/?avisos=1');
  });

  it('selects every page, and forgets it when the filters change', async () => {
    const page = await open();
    await page.click('Seleccionar');
    await page.click('Seleccionar todas');
    await page.respond('/api/admin/questions/ids?oppositionId=o1', ['q1', 'q2', 'q3']);
    expect(page.text).toContain('3 seleccionadas');

    const type = page.element.querySelector<HTMLSelectElement>('select[aria-label=Tipo]')!;
    type.value = 'PRACTICAL';
    type.dispatchEvent(new Event('change'));
    await page.settle();
    await page.respond('/api/admin/questions?oppositionId=o1&type=PRACTICAL&page=1', LIST);
    expect(page.text).toContain('0 seleccionadas');
  });
});
