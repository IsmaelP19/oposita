import { TestBed } from '@angular/core/testing';
import type { DailyPlan, Dashboard } from '../../core/models';
import { PageHarness, topic } from '../../testing/page-harness';
import { DashboardPage } from './dashboard.page';

const URL = '/api/oppositions/o1/dashboard';
const PLAN: DailyPlan = {
  exam: null,
  reviews: { due: 25, doneToday: 0 },
  topics: { studied: [], pending: [{ id: 't2', reason: 'WEAK', correct: 3, total: 10 }] },
  mockExam: { due: true, doneToday: false },
  cards: { total: 0, due: 0, fresh: 0, doneToday: 0 },
};

function dashboard(plan: Partial<DailyPlan> = {}, data: Partial<Dashboard> = {}): Dashboard {
  return {
    opposition: { id: 'o1', name: 'Técnico', organization: 'Ayuntamiento', year: 2026 },
    totals: {
      questionCount: 24,
      newCount: 24,
      correctCount: 0,
      failedCount: 0,
      consolidatedCount: 0,
      correctAnswers: 0,
      wrongAnswers: 0,
    },
    plan: { ...PLAN, ...plan },
    dueCount: 25,
    initialTestDone: true,
    exams: { count: 0, averageScore: null },
    recentSessions: [],
    inProgress: null,
    topics: [topic(1), topic(2)],
    ...data,
  } as Dashboard;
}

async function open(data: Dashboard): Promise<PageHarness<DashboardPage>> {
  const page = new PageHarness(DashboardPage);
  await page.respond(URL, data);
  return page;
}

describe('DashboardPage', () => {
  beforeAll(() => {
    // jsdom has no modal dialogs.
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
  });

  it('says what to do today and why', async () => {
    const { text, element } = await open(dashboard());
    expect(text).toContain('25 preguntas, en tandas de 20');
    expect(text).toContain('Para reforzar: 3 de 10 en tus últimas respuestas');
    expect(text).toContain('Simulacro de la semana');
    expect(element.querySelector('a[href="/temas/t2"]')?.textContent).toContain('Leer');
  });

  it('starts the review and the short test of the topic', async () => {
    const page = await open(dashboard());
    await page.click('Repasar');
    expect(await page.startedTest()).toMatchObject({ mode: 'REVIEW', questionCount: 20 });
    await page.click('Hacer el test del tema 2');
    expect(await page.startedTest()).toMatchObject({
      mode: 'TOPICS',
      topicIds: ['t2'],
      questionCount: 10,
    });
  });

  it('says when everything is done', async () => {
    const { text } = await open(
      dashboard({
        reviews: { due: 0, doneToday: 8 },
        topics: { studied: ['t2'], pending: [] },
        mockExam: { due: false, doneToday: false },
      }),
    );
    expect(text).toContain('Repaso de hoy, hecho');
    expect(text).toContain('Has terminado lo de hoy');
  });

  it('offers the cards of today, and is not finished without them', async () => {
    const plan = {
      reviews: { due: 0, doneToday: 8 },
      topics: { studied: ['t2'], pending: [] },
      mockExam: { due: false, doneToday: false },
    };
    const cards = { total: 40, due: 8, fresh: 1, doneToday: 0 };
    const { text } = await open(dashboard({ ...plan, cards }));
    expect(text).toContain('8 por repasar y 1 nueva');
    expect(text).not.toContain('Has terminado lo de hoy');
    TestBed.resetTestingModule();
    const done = await open(
      dashboard({ ...plan, cards: { total: 40, due: 0, fresh: 0, doneToday: 9 } }),
    );
    expect(done.text).toContain('Tarjetas de hoy, hechas');
    expect(done.text).toContain('Has terminado lo de hoy');
  });

  it('offers the initial test until it is done', async () => {
    const page = await open(dashboard({}, { initialTestDone: false }));
    await page.click('Empezar la prueba');
    expect(await page.startedTest()).toMatchObject({ mode: 'INITIAL' });
  });

  it('saves the exam date and works out the plan again', async () => {
    const page = await open(dashboard());
    await page.click('Poner fecha');
    const input = page.element.querySelector<HTMLInputElement>('#exam-on')!;
    input.value = '2027-03-01';
    input.dispatchEvent(new Event('input'));
    await page.settle();
    await page.click('Guardar');
    const save = page.http.expectOne('/api/oppositions/o1/exam-date');
    expect(save.request.body).toEqual({ examOn: '2027-03-01', isEstimated: true });
    save.flush(null);
    await page.settle();
    const exam = { examOn: '2027-03-01', isEstimated: true, daysLeft: 65 };
    await page.respond(URL, dashboard({ exam }));
    expect(page.text).toContain('Faltan 65 días para el examen (fecha estimada)');
  });

  it('warns that the date has gone by', async () => {
    const exam = { examOn: '2026-12-01', isEstimated: false, daysLeft: -25 };
    expect((await open(dashboard({ exam }))).text).toContain('ya ha pasado');
  });
});
