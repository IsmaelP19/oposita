import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import type { Correction, Session, SessionQuestion } from '../../core/models';
import { SessionPage } from './session.page';

const URL = '/api/sessions/s1';

function question(position: number): SessionQuestion {
  return {
    id: `q${position}`,
    questionId: `bank-${position}`,
    position,
    sectionPosition: 0,
    topicNumber: 8,
    topicTitle: 'Redes TCP/IP',
    type: 'THEORETICAL',
    difficulty: 'EASY',
    statement: `Enunciado ${position + 1}`,
    options: ['Uno', 'Dos', 'Tres'],
    hideOptions: false,
    selectedIndex: null,
    confidence: null,
    mistakeReason: null,
    seenBefore: false,
    leftBlank: false,
    bookmarked: false,
    reported: false,
    correction: null,
  };
}

function session(mode: 'RANDOM' | 'EXAM'): Session {
  const isExam = mode === 'EXAM';
  return {
    id: 's1',
    mode,
    status: 'IN_PROGRESS',
    title: 'Prueba',
    totalQuestions: 2,
    correctCount: 0,
    wrongCount: 0,
    blankCount: 0,
    score: null,
    maxScore: isExam ? 10 : null,
    passed: null,
    startedAt: new Date().toISOString(),
    deadlineAt: null,
    finishedAt: null,
    oppositionId: 'o1',
    immediateFeedback: !isExam,
    rules: isExam
      ? {
          maxScore: 10,
          passScore: 5,
          penaltyNumerator: 1,
          penaltyDenominator: 3,
          durationMinutes: null,
          sections: [{ name: 'Parte teórica', questionCount: 2 }],
        }
      : null,
    risk: null,
    serverTime: new Date().toISOString(),
    questions: [question(0), question(1)],
  };
}

const correction = (isCorrect: boolean): Correction => ({
  isCorrect,
  correctIndex: 0,
  explanation: 'Porque sí',
  source: 'RFC 791',
  reference: null,
  isGenerated: false,
  documentId: null,
  sourcePage: null,
});

describe('SessionPage', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<SessionPage>;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    // jsdom does not implement modal dialogs.
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function (value?: string) {
      if (value !== undefined) this.returnValue = value;
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
    window.scrollTo = () => undefined;
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => http.verify());

  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  };
  const page = () => fixture.nativeElement as HTMLElement;
  const buttons = (scope: ParentNode = page()) => [...scope.querySelectorAll('button')];
  const button = (name: string, scope?: ParentNode) => {
    const found = buttons(scope).find(
      (item) => item.textContent?.trim() === name || item.getAttribute('aria-label') === name,
    );
    if (!found) throw new Error(`No button "${name}"`);
    return found;
  };
  const click = async (name: string, scope?: ParentNode) => {
    button(name, scope).click();
    await settle();
  };
  const press = async (key: string) => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key }));
    await settle();
  };
  const dialog = (heading: string) =>
    [...page().querySelectorAll('dialog')].find((item) =>
      item.querySelector('h2')?.textContent?.includes(heading),
    )!;
  const answerRequest = (id: string) => http.expectOne(`${URL}/questions/${id}/answer`);

  async function open(mode: 'RANDOM' | 'EXAM', test = session(mode)): Promise<void> {
    fixture = TestBed.createComponent(SessionPage);
    fixture.componentRef.setInput('id', 's1');
    fixture.detectChanges();
    http.expectOne(URL).flush(test);
    await settle();
  }

  it('corrects a practice answer and then lets the user move on', async () => {
    await open('RANDOM');
    await press('2');
    const request = answerRequest('q0');
    expect(request.request.body).toEqual({ selectedIndex: 1, confidence: 'SURE' });
    request.flush({ selectedIndex: 1, correction: correction(false) });
    await settle();
    expect(page().textContent).toContain('Incorrecta');
    expect(page().textContent).toContain('RFC 791');

    // A corrected question takes no more answers.
    await press('1');
    http.expectNone(`${URL}/questions/q0/answer`);

    await click('Siguiente');
    expect(page().querySelector('main h2')?.textContent).toContain('Enunciado 2');
  });

  it('lets a practice question wait until the end without showing its solution', async () => {
    await open('RANDOM');
    await click('Siguiente');
    const skipped = answerRequest('q0');
    expect(skipped.request.body).toEqual({ selectedIndex: null });
    skipped.flush({ selectedIndex: null, correction: null });
    await settle();
    expect(page().querySelector('main h2')?.textContent).toContain('Enunciado 2');

    await press('1');
    answerRequest('q1').flush({ selectedIndex: 0, correction: correction(true) });
    await settle();
    await click('Ver resultado', page().querySelector('footer')!);
    const confirm = dialog('¿Terminar el test?');
    expect(confirm.textContent).toContain('1 pregunta sin responder');
    http.expectNone(`${URL}/finish`);

    await click('Volver a ellas', confirm);
    expect(page().querySelector('main h2')?.textContent).toContain('Enunciado 1');
    expect(page().textContent).not.toContain('RFC 791');
    await press('2');
    answerRequest('q0').flush({ selectedIndex: 1, correction: correction(false) });
    await settle();
    expect(page().textContent).toContain('Incorrecta');

    // Nothing is left, so it finishes without asking.
    await click('Ver resultado', page().querySelector('footer')!);
    http.expectOne(`${URL}/finish`).flush({});
    await settle();
    expect(navigate).toHaveBeenCalledWith(['/test', 's1', 'resultado'], { replaceUrl: true });
  });

  it('goes only through the skipped questions once all have been seen', async () => {
    const test = session('RANDOM');
    const done = { selectedIndex: 0, correction: correction(true) };
    test.questions = [0, 1, 2, 3, 4].map((n) => ({
      ...question(n),
      ...(n === 1 || n === 3 ? { leftBlank: true } : done),
    }));
    test.totalQuestions = 5;
    await open('RANDOM', test);
    expect(page().querySelector('main h2')?.textContent).toContain('Enunciado 2');
    await click('Siguiente');
    expect(page().querySelector('main h2')?.textContent).toContain('Enunciado 4');
    expect(button('Ver resultado', page().querySelector('footer')!).disabled).toBe(false);
  });

  it('keeps the question open when the correction does not arrive', async () => {
    await open('RANDOM');
    await press('1');
    answerRequest('q0').error(new ProgressEvent('error'));
    await settle();
    expect(page().textContent).not.toContain('Correcta');

    await press('1');
    answerRequest('q0').flush({ selectedIndex: 0, correction: correction(true) });
    await settle();
    expect(page().textContent).toContain('Correcta');
  });

  it('lets an exam answer be changed and left blank, without correcting it', async () => {
    await open('EXAM');
    await press('1');
    answerRequest('q0').flush({ selectedIndex: 0, correction: null });
    await settle();
    expect(page().textContent).not.toContain('Correcta');

    await click('Dejar en blanco');
    const cleared = answerRequest('q0');
    expect(cleared.request.body).toEqual({ selectedIndex: null });
    cleared.flush({ selectedIndex: null, correction: null });
    await settle();
    expect(dialog('Hoja de respuestas').textContent).toContain('0 respondidas, 2 en blanco');
  });

  it('asks before submitting an exam with blanks', async () => {
    await open('EXAM');
    await click('Siguiente');
    await click('Entregar', page().querySelector('footer')!);
    const confirm = dialog('¿Entregar el examen?');
    expect(confirm.textContent).toContain('2 preguntas');

    await click('Seguir revisando', confirm);
    http.expectNone(`${URL}/finish`);

    await click('Entregar', page().querySelector('footer')!);
    await click('Entregar', confirm);
    http.expectOne(`${URL}/finish`).flush({});
    await settle();
    expect(navigate).toHaveBeenCalledWith(['/test', 's1', 'resultado'], { replaceUrl: true });
  });

  it('keeps exam answers while offline and does not submit without them', async () => {
    await open('EXAM');
    await press('3');
    answerRequest('q0').error(new ProgressEvent('error'));
    await settle();
    expect(page().textContent).toContain('Hay respuestas sin guardar');

    await click('Siguiente');
    await click('Entregar', page().querySelector('footer')!);
    await click('Entregar', dialog('¿Entregar el examen?'));
    answerRequest('q0').error(new ProgressEvent('error'));
    await settle();
    http.expectNone(`${URL}/finish`);

    window.dispatchEvent(new Event('online'));
    await settle();
    const retry = answerRequest('q0');
    expect(retry.request.body).toEqual({ selectedIndex: 2, confidence: 'SURE' });
    retry.flush({ selectedIndex: 2, correction: null });
    await settle();
    expect(page().textContent).not.toContain('Hay respuestas sin guardar');
  });

  it('sends how sure the user is, and starts again as sure in the next one', async () => {
    await open('RANDOM');
    expect(button('Seguro').getAttribute('aria-pressed')).toBe('true');
    await click('Al azar');
    http.expectNone(`${URL}/questions/q0/answer`);
    await press('1');
    const request = answerRequest('q0');
    expect(request.request.body).toEqual({ selectedIndex: 0, confidence: 'GUESS' });
    request.flush({ selectedIndex: 0, confidence: 'GUESS', correction: correction(true) });
    await settle();
    expect(page().textContent).toContain('Has acertado al azar');
    await click('Siguiente');
    expect(button('Seguro').getAttribute('aria-pressed')).toBe('true');
  });

  it('changes how sure an exam answer is without choosing it again', async () => {
    await open('EXAM');
    await press('2');
    answerRequest('q0').flush({ selectedIndex: 1, confidence: 'SURE', correction: null });
    await settle();
    await click('Dudo');
    const changed = answerRequest('q0');
    expect(changed.request.body).toEqual({ selectedIndex: 1, confidence: 'UNSURE' });
    changed.flush({ selectedIndex: 1, confidence: 'UNSURE', correction: null });
    await settle();
  });

  it('hides the options until they are asked for', async () => {
    const test = session('RANDOM');
    test.questions[0] = { ...question(0), hideOptions: true };
    await open('RANDOM', test);
    expect(page().textContent).not.toContain('Tres');
    await press('1');
    http.expectNone(`${URL}/questions/q0/answer`);
    await click('Ver opciones');
    expect(page().textContent).toContain('Tres');
    await press('1');
    answerRequest('q0').flush({
      selectedIndex: 0,
      confidence: 'SURE',
      correction: correction(true),
    });
    await settle();
  });

  it('notes why a question was failed, and removes it', async () => {
    await open('RANDOM');
    await press('2');
    answerRequest('q0').flush({
      selectedIndex: 1,
      confidence: 'SURE',
      correction: correction(false),
    });
    await settle();
    for (const reason of ['MISREAD', null]) {
      await click('Leí mal');
      const request = http.expectOne(`${URL}/questions/q0/mistake-reason`);
      expect(request.request.body).toEqual({ reason });
      request.flush(null);
      await settle();
      expect(button('Leí mal').getAttribute('aria-pressed')).toBe(String(reason !== null));
    }
  });

  it('abandons only after confirming', async () => {
    await open('RANDOM');
    await click('Salir del test');
    await click('Abandonar el test', dialog('¿Salir del test?'));
    http.expectNone(`${URL}/abandon`);
    await click('Abandonar', dialog('¿Abandonar el test?'));
    http.expectOne(`${URL}/abandon`).flush(null);
    await settle();
    expect(navigate).toHaveBeenCalledWith(['/']);
  });
});
