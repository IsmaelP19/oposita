import type { Session, SessionQuestion } from '../../core/models';
import { PageHarness } from '../../testing/page-harness';
import { ResultPage } from './result.page';

function question(position: number, isCorrect: boolean | null, seenBefore: boolean) {
  return {
    id: `q${position}`,
    questionId: `bank-${position}`,
    position,
    sectionPosition: 0,
    topicNumber: 8,
    topicTitle: 'Redes',
    type: 'THEORETICAL',
    difficulty: 'EASY',
    statement: `Enunciado ${position}`,
    options: ['Uno', 'Dos', 'Tres'],
    selectedIndex: isCorrect === null ? null : isCorrect ? 0 : 1,
    confidence: null,
    mistakeReason: null,
    leftBlank: isCorrect === null,
    seenBefore,
    bookmarked: false,
    reported: false,
    correction: {
      isCorrect,
      correctIndex: 0,
      explanation: 'Porque sí',
      source: null,
      reference: null,
      isGenerated: false,
      documentId: null,
      sourcePage: null,
    },
  } as SessionQuestion;
}

const EXAM = {
  id: 's0',
  mode: 'EXAM',
  status: 'COMPLETED',
  title: 'Examen',
  totalQuestions: 4,
  correctCount: 2,
  wrongCount: 1,
  blankCount: 1,
  score: 4.17,
  maxScore: 10,
  passed: false,
  startedAt: '2026-12-26T10:00:00Z',
  finishedAt: '2026-12-26T10:30:00Z',
  rules: null,
  risk: null,
  questions: [
    question(0, true, false),
    question(1, false, false),
    question(2, true, true),
    question(3, null, true),
  ],
} as unknown as Session;

async function open(session: Session): Promise<PageHarness<ResultPage>> {
  const page = new PageHarness(ResultPage, { id: 's0' });
  await page.respond('/api/sessions/s0', session);
  return page;
}

describe('ResultPage', () => {
  it('gives the mark and sets the new questions apart', async () => {
    const { text } = await open(EXAM);
    expect(text).toContain('Suspenso');
    expect(text).toContain('1 de 2 correctas (50 %)');
    expect(text).toContain('Otro simulacro');
  });

  it('filters the failed questions and starts their review', async () => {
    const page = await open(EXAM);
    await page.click('Errores 1');
    expect(page.element.querySelectorAll('details')).toHaveLength(1);
    expect(page.text).toContain('Enunciado 1');
    await page.click('Repasar mis errores');
    expect(await page.startedTest()).toMatchObject({ mode: 'REVIEW', questionCount: 20 });
  });

  it('sets apart what was known, and starts with the mistakes made being sure', async () => {
    const given = ['UNSURE', 'GUESS', 'SURE', null, 'SURE'] as const;
    const questions = [...EXAM.questions, question(4, false, false)].map((item, index) => ({
      ...item,
      confidence: given[index],
    }));
    const page = await open({ ...EXAM, questions, risk: { UNSURE: 0.5, GUESS: -0.33 } });
    expect(page.text).toContain('Con dudas');
    expect(page.text).toContain('+0,50 puntos');
    expect(page.text).toContain('−0,33 puntos');
    expect(page.text).toContain('1 pregunta que creías saber');
    await page.click('Errores 2');
    const [first] = page.element.querySelectorAll('details');
    expect(first.textContent).toContain('Enunciado 4');
    expect(first.textContent).toContain('Creías saberla');
  });

  it('says nothing of it when every answer was sure', async () => {
    const { text } = await open(EXAM);
    expect(text).not.toContain('Según cómo respondiste');
  });

  it('goes back to a test that is not finished', async () => {
    const page = await open({ ...EXAM, status: 'IN_PROGRESS' });
    expect(page.navigate).toHaveBeenCalledWith(['/test', 's0'], { replaceUrl: true });
  });
});
