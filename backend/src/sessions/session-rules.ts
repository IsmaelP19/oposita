import { AppError } from '../common/app-error.js';
import {
  toNumber,
  type Confidence,
  type Numeric,
  type SessionMode,
  type SessionStatus,
} from '../common/domain.js';
import { scoreExam } from '../exams/scoring.js';
import { toOutcome, type AnswerOutcome } from '../progress/progress.js';
import {
  hasImmediateFeedback,
  isSkipped,
  type ExamRules,
} from './session-view.js';

export const MAX_PRACTICE_QUESTIONS = 200;

/** Allows for the last answer still being on its way when time runs out. */
export const DEADLINE_GRACE_MS = 5_000;

const FIXED_LENGTH: readonly SessionMode[] = ['EXAM', 'CASE', 'INITIAL'];
const TITLES: Record<
  Exclude<SessionMode, 'EXAM' | 'TOPICS' | 'CASE'>,
  string
> = {
  RANDOM: 'Test aleatorio',
  REVIEW: 'Repaso de hoy',
  BOOKMARKS: 'Favoritas',
  INITIAL: 'Prueba inicial',
};

/** What the client asks for, already validated. */
export interface SessionRequest {
  oppositionId: string;
  mode: SessionMode;
  topicIds?: string[];
  caseName?: string;
  questionCount?: number;
  randomOrder?: boolean;
  onlyNew?: boolean;
  fromMemory?: boolean;
  examConfigurationId?: string;
}

/** The other modes need a number of questions. */
export const hasFixedLength = (mode: SessionMode) =>
  FIXED_LENGTH.includes(mode);

/** An exam always shows its options, like the real one. */
export const hidesOptions = ({ mode, fromMemory }: SessionRequest) =>
  mode !== 'EXAM' && fromMemory === true;

export function sessionTitle(
  { mode, caseName }: SessionRequest,
  rules: ExamRules | null,
  questions: readonly { topicNumber: number; topicTitle: string }[],
): string {
  if (mode === 'EXAM') return rules?.configurationName ?? 'Simulacro';
  if (mode === 'CASE') return caseName!;
  if (mode !== 'TOPICS') return TITLES[mode];
  const topics = new Map(questions.map((q) => [q.topicNumber, q.topicTitle]));
  const [[number, title]] = topics;
  return topics.size === 1
    ? `Tema ${number}. ${title}`
    : `Test de ${topics.size} temas`;
}

export function sessionDeadline(
  startedAt: Date,
  rules: ExamRules | null,
): Date | null {
  return rules?.durationMinutes
    ? new Date(startedAt.getTime() + rules.durationMinutes * 60_000)
    : null;
}

interface OpenSession {
  mode: SessionMode;
  status: SessionStatus;
  deadlineAt: Date | null;
}

export function isExpired({
  status,
  deadlineAt,
}: Omit<OpenSession, 'mode'>): boolean {
  return (
    status === 'IN_PROGRESS' &&
    deadlineAt !== null &&
    deadlineAt.getTime() + DEADLINE_GRACE_MS < Date.now()
  );
}

export interface GivenAnswer {
  /** Position in the options as shown. Null leaves it blank for now. */
  selectedIndex: number | null;
  /** Null if the client did not ask. */
  confidence: Confidence | null;
}

export interface AnswerDecision {
  /** What changes in the question. Null if nothing does. */
  changes: {
    selectedIndex?: number | null;
    confidence?: Confidence | null;
    isCorrect?: boolean;
    answeredAt: Date | null;
  } | null;
  /** What to record in the progress of the question. */
  outcome: AnswerOutcome | null;
  reveals: boolean;
}

/**
 * Practice: the first answer is final and returns its correction. A skipped
 * question reveals nothing and can still be answered until the test ends.
 * Exam: the answer can be changed or cleared, and nothing is revealed.
 */
export function decideAnswer(
  session: OpenSession,
  question: {
    options: readonly string[];
    correctIndex: number;
    selectedIndex: number | null;
  },
  { selectedIndex, confidence }: GivenAnswer,
  now: Date,
): AnswerDecision {
  if (session.status !== 'IN_PROGRESS' || isExpired(session)) {
    throw AppError.conflict(
      'SESSION_CLOSED',
      'Este test ya ha terminado y no admite más respuestas.',
    );
  }
  if (selectedIndex !== null && selectedIndex >= question.options.length) {
    throw AppError.badRequest('INVALID_OPTION', 'La opción elegida no existe.');
  }
  if (!hasImmediateFeedback(session.mode)) {
    return {
      changes:
        selectedIndex === null
          ? { selectedIndex, confidence: null, answeredAt: null }
          : { selectedIndex, confidence, answeredAt: now },
      outcome: null,
      reveals: false,
    };
  }
  // A retry after a lost reply gets the original correction back.
  if (question.selectedIndex !== null) {
    return { changes: null, outcome: null, reveals: true };
  }
  if (selectedIndex === null) {
    return { changes: { answeredAt: now }, outcome: null, reveals: false };
  }
  const isCorrect = selectedIndex === question.correctIndex;
  return {
    changes: { selectedIndex, confidence, isCorrect, answeredAt: now },
    outcome: toOutcome(isCorrect, confidence),
    reveals: true,
  };
}

/** Only what has been corrected, so that asking tells nothing about the rest. */
export function checkMistake({
  isCorrect,
}: {
  isCorrect: boolean | null;
}): void {
  if (isCorrect !== false) {
    throw AppError.conflict(
      'NOT_A_MISTAKE',
      'Solo puedes indicar el motivo de una respuesta fallada.',
    );
  }
}

interface GradedQuestion {
  questionId: string | null;
  selectedIndex: number | null;
  confidence: Confidence | null;
  correctIndex: number;
  answeredAt: Date | null;
  pointsPerQuestion: Numeric;
}

/** Result of a test, and the answers that its end adds to the progress. */
export function gradeSession(
  session: OpenSession & {
    examRules: unknown;
    questions: readonly GradedQuestion[];
  },
  now: Date,
) {
  if (session.status !== 'IN_PROGRESS') {
    throw AppError.conflict('SESSION_CLOSED', 'Este test se abandonó.');
  }
  const graded = session.questions.map((question) => ({
    ...question,
    isCorrect:
      question.selectedIndex === null
        ? null
        : question.selectedIndex === question.correctIndex,
  }));
  // In practice, the rest was recorded as it was answered. A question never
  // reached, because the test ended early, is not a mistake.
  const recorded = hasImmediateFeedback(session.mode)
    ? graded.filter(isSkipped)
    : graded;
  const rules = session.examRules as ExamRules | null;
  const { score, passed, ...counts } = scoreExam(
    graded.map(({ pointsPerQuestion, isCorrect }) => ({
      points: toNumber(pointsPerQuestion),
      isCorrect,
    })),
    rules ?? {
      maxScore: 10,
      passScore: 0,
      penaltyNumerator: 0,
      penaltyDenominator: 1,
    },
  );
  const { deadlineAt } = session;
  return {
    answers: recorded.map(({ questionId, isCorrect, confidence }) => ({
      questionId,
      outcome: toOutcome(isCorrect, confidence),
    })),
    result: {
      status: 'COMPLETED' as const,
      ...counts,
      // Practice tests report accuracy, not a mark.
      score: rules ? score : null,
      passed: rules ? passed : null,
      finishedAt: deadlineAt && deadlineAt < now ? deadlineAt : now,
    },
  };
}
