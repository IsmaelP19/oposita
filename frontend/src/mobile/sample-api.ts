import { HttpErrorResponse, type HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import type {
  Correction,
  CreateSession,
  Dashboard,
  ProgressTotals,
  Session,
  SessionSummary,
  Statistics,
  Study,
  TopicProgress,
} from '../app/core/models';

/**
 * Made-up answers for the prototype, kept in memory. The local engine will take
 * this place, behind the same requests.
 */

const OPPOSITION = { id: 'o1', name: 'Oposición de ejemplo', organization: 'Prueba', year: 2027 };

const BANK = [
  { statement: '¿Cuántos bits tiene un byte?', options: ['4', '8', '16'], correct: 1 },
  { statement: '¿Cuánto es 7 × 6?', options: ['42', '36', '48'], correct: 0 },
  {
    statement: '¿Qué puerto usa HTTPS si no se indica otro?',
    options: ['80', '22', '443'],
    correct: 2,
  },
];

const NO_ANSWERS: ProgressTotals = {
  questionCount: BANK.length,
  newCount: BANK.length,
  correctCount: 0,
  failedCount: 0,
  consolidatedCount: 0,
  correctAnswers: 0,
  wrongAnswers: 0,
};
const TOPIC: TopicProgress = {
  ...NO_ANSWERS,
  id: 't1',
  number: 1,
  title: 'Tema de ejemplo',
  description: null,
};

const sessions = new Map<string, Session>();

const summaries = (): SessionSummary[] => [...sessions.values()].reverse();
const running = () => [...sessions.values()].find(({ status }) => status === 'IN_PROGRESS');

function create({ mode }: CreateSession): Session {
  const id = `s${sessions.size + 1}`;
  const isExam = mode === 'EXAM';
  const now = new Date();
  const rules = {
    maxScore: 10,
    passScore: 5,
    penaltyNumerator: 1,
    penaltyDenominator: 3,
    durationMinutes: 5,
    sections: [{ name: 'Teoría', questionCount: BANK.length }],
  };
  const session: Session = {
    id,
    mode,
    status: 'IN_PROGRESS',
    title: isExam ? 'Simulacro de ejemplo' : 'Test de ejemplo',
    totalQuestions: BANK.length,
    correctCount: 0,
    wrongCount: 0,
    blankCount: 0,
    score: null,
    maxScore: isExam ? 10 : null,
    passed: null,
    startedAt: now.toISOString(),
    deadlineAt: isExam ? new Date(now.getTime() + 5 * 60_000).toISOString() : null,
    finishedAt: null,
    oppositionId: OPPOSITION.id,
    immediateFeedback: !isExam,
    rules: isExam ? rules : null,
    serverTime: now.toISOString(),
    questions: BANK.map(({ statement, options }, position) => ({
      id: `${id}-${position}`,
      questionId: `q${position}`,
      position,
      sectionPosition: 0,
      topicNumber: TOPIC.number,
      topicTitle: TOPIC.title,
      type: 'THEORETICAL',
      difficulty: 'EASY',
      statement,
      options,
      selectedIndex: null,
      leftBlank: false,
      seenBefore: false,
      bookmarked: false,
      correction: null,
    })),
  };
  sessions.set(id, session);
  return session;
}

function correct(position: number, selectedIndex: number | null): Correction {
  return {
    isCorrect: selectedIndex === null ? null : selectedIndex === BANK[position].correct,
    correctIndex: BANK[position].correct,
    explanation: 'Explicación de ejemplo.',
    source: 'Dato inventado para el prototipo',
    reference: null,
    isGenerated: false,
    documentId: null,
    sourcePage: null,
  };
}

function answer(session: Session, id: string, selectedIndex: number | null) {
  const question = session.questions.find((candidate) => candidate.id === id)!;
  question.selectedIndex = selectedIndex;
  question.leftBlank = selectedIndex === null && session.immediateFeedback;
  if (session.immediateFeedback && selectedIndex !== null) {
    question.correction = correct(question.position, selectedIndex);
  }
  return { selectedIndex, correction: question.correction };
}

function finish(session: Session): Session {
  for (const question of session.questions) {
    question.correction = correct(question.position, question.selectedIndex);
    question.leftBlank = question.selectedIndex === null;
  }
  const count = (value: boolean | null) =>
    session.questions.filter(({ correction }) => correction!.isCorrect === value).length;
  Object.assign(session, {
    status: 'COMPLETED',
    finishedAt: new Date().toISOString(),
    correctCount: count(true),
    wrongCount: count(false),
    blankCount: count(null),
  });
  if (session.rules) {
    const net = Math.max(0, session.correctCount - session.wrongCount / 3);
    session.score = Math.round((net / BANK.length) * 1000) / 100;
    session.passed = session.score >= session.rules.passScore;
  }
  return session;
}

function dashboard(): Dashboard {
  const current = running();
  return {
    opposition: OPPOSITION,
    totals: NO_ANSWERS,
    plan: {
      exam: null,
      reviews: { due: 0, doneToday: 0 },
      topics: { studied: [], pending: [{ id: 't1', reason: 'NEW', correct: 0, total: 0 }] },
      mockExam: { due: true, doneToday: false },
    },
    dueCount: 0,
    initialTestDone: summaries().some(({ status }) => status === 'COMPLETED'),
    exams: { count: 0, averageScore: null },
    topics: [TOPIC],
    recentSessions: summaries().filter(({ status }) => status === 'COMPLETED'),
    inProgress: current
      ? {
          ...current,
          answeredCount: current.questions.filter((q) => q.selectedIndex !== null).length,
        }
      : null,
  };
}

const STUDY: Study = {
  opposition: { ...OPPOSITION, officialReference: null, officialUrl: null },
  topics: [TOPIC],
  cases: [],
  bookmarkedCount: 0,
  consolidationStreak: 3,
  availableByType: { THEORETICAL: BANK.length },
  exams: [
    {
      id: 'e1',
      name: 'Simulacro de ejemplo',
      isDefault: true,
      durationMinutes: 5,
      maxScore: 10,
      passScore: 5,
      penaltyNumerator: 1,
      penaltyDenominator: 3,
      sections: [{ name: 'Teoría', questionType: 'THEORETICAL', questionCount: BANK.length }],
    },
  ],
};

const page = <T>(items: T[]) => ({ items, total: items.length, page: 1, pageSize: 20 });

/** Undefined when the prototype does not have that request. */
function respond(method: string, path: string, body: unknown): unknown {
  const [, kind, id, action, questionId] = path.split('/').slice(1);
  const session = kind === 'sessions' && id ? sessions.get(id) : undefined;
  switch (`${method} ${[kind, action].filter(Boolean).join('/')}`) {
    case 'GET auth':
      return id === 'me'
        ? {
            id: 'u1',
            email: '',
            displayName: 'iPhone',
            role: 'USER',
            activeOppositionId: OPPOSITION.id,
          }
        : { registrationEnabled: false, fixedUser: 'owner' };
    case 'GET oppositions':
      return [{ ...OPPOSITION, slug: 'ejemplo', group: null, isPublished: true }];
    case 'GET oppositions/dashboard':
      return dashboard();
    case 'GET oppositions/study':
      return STUDY;
    case 'GET oppositions/my-questions':
      return page([]);
    case 'GET oppositions/statistics':
      return {
        totals: { ...NO_ANSWERS, blankAnswers: 0 },
        topics: [TOPIC],
        weakTopics: [],
        daily: [],
        exams: [],
      } satisfies Statistics;
    case 'GET topics':
      return {
        id: TOPIC.id,
        number: TOPIC.number,
        title: TOPIC.title,
        points: [],
        summary: '## Resumen\n\nTexto de **ejemplo** para ver cómo se lee.',
        documents: [],
        progress: TOPIC,
        previous: null,
        next: null,
      };
    case 'PUT bookmarks':
    case 'DELETE bookmarks':
      return null;
    case 'POST sessions':
      return create(body as CreateSession);
    case 'GET sessions':
      return id ? session : page(summaries());
    case 'PUT sessions/questions':
      return (
        session &&
        answer(session, questionId, (body as { selectedIndex: number | null }).selectedIndex)
      );
    case 'POST sessions/finish':
      return session && finish(session);
    case 'POST sessions/abandon':
      if (session) session.status = 'ABANDONED';
      return null;
    default:
      return undefined;
  }
}

export const sampleApi: HttpInterceptorFn = (request, next) => {
  const path = request.url.split('?')[0];
  if (!path.startsWith('/api/')) return next(request);
  const body = respond(request.method, path, request.body);
  if (body === undefined) {
    return throwError(
      () =>
        new HttpErrorResponse({
          status: 501,
          url: request.url,
          error: { code: 'NOT_IN_PROTOTYPE', message: 'El prototipo no incluye esto.' },
        }),
    );
  }
  // A copy, as from a server, so that the pages never share the stored object.
  return of(new HttpResponse({ status: 200, url: request.url, body: structuredClone(body) }));
};
