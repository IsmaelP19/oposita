import { PageHarness } from '../app/testing/page-harness';
import { BankPage } from './bank.page';

const QUESTION = {
  id: 'q1',
  topic: { id: 't1', number: 1, title: 'Uno' },
  type: 'THEORETICAL',
  difficulty: 'EASY',
  statement: 'Enunciado',
  options: ['Primera', 'Segunda', 'Tercera'],
  correctOptionIndex: 1,
  explanation: 'Porque lo dice la ley.',
  source: null,
  reference: null,
  isGenerated: false,
  sourcePage: null,
  isActive: true,
  reports: [],
};
const list = '/api/admin/questions?oppositionId=o1&page=1';

describe('BankPage', () => {
  async function open(changes = {}) {
    const page = new PageHarness(BankPage, {}, false);
    await page.respond('/api/oppositions/o1/study', { topics: [] });
    const items = [{ ...QUESTION, ...changes }];
    await page.respond(list, { items, total: 1, page: 1, pageSize: 20 });
    return page;
  }

  it('hides the answer until it is asked for', async () => {
    const page = await open();
    expect(page.text).toContain('Segunda');
    expect(page.text).not.toContain('Respuesta correcta');
    expect(page.text).not.toContain('Porque lo dice la ley.');
    await page.click('Ver respuesta');
    expect(page.text).toContain('Respuesta correcta: Segunda');
    expect(page.text).toContain('Porque lo dice la ley.');
    await page.click('Ocultar respuesta');
    expect(page.text).not.toContain('Respuesta correcta');
  });

  it('shows the report, and only those that have one', async () => {
    const page = await open({ reports: [{ note: 'Es la C', reportedAt: '' }] });
    await page.click('Ver respuesta');
    expect(page.text).toContain('Tu aviso: «Es la C»');
    page.element.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    await page.settle();
    page.http.expectOne('/api/admin/questions?oppositionId=o1&reported=true&page=1');
  });
});
