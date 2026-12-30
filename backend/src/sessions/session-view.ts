import {
  toNumber,
  type Confidence,
  type Difficulty,
  type MistakeReason,
  type Numeric,
  type QuestionType,
  type SessionMode,
  type SessionStatus,
} from '../common/domain.js';
import { riskBalance } from '../exams/scoring.js';
import { needsOptions } from '../questions/needs-options.js';

/** Copy of the exam configuration stored with each exam session. */
export interface ExamRules {
  configurationName: string;
  maxScore: number;
  passScore: number;
  penaltyNumerator: number;
  penaltyDenominator: number;
  durationMinutes: number | null;
  sections: { name: string; questionCount: number }[];
}

/** A test as it is stored. */
export interface SessionRecord {
  id: string;
  oppositionId: string;
  mode: SessionMode;
  status: SessionStatus;
  title: string;
  /** The options are hidden until the user asks for them. */
  fromMemory: boolean;
  /** `ExamRules`, or null in practice modes. */
  examRules: unknown;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  score: Numeric | null;
  passed: boolean | null;
  startedAt: Date;
  deadlineAt: Date | null;
  finishedAt: Date | null;
}

export interface SessionQuestion {
  id: string;
  questionId: string | null;
  position: number;
  sectionPosition: number;
  topicNumber: number;
  topicTitle: string;
  type: QuestionType;
  difficulty: Difficulty;
  statement: string;
  options: string[];
  selectedIndex: number | null;
  confidence: Confidence | null;
  mistakeReason: MistakeReason | null;
  pointsPerQuestion: Numeric;
  seenBefore: boolean;
  answeredAt: Date | null;
  isCorrect: boolean | null;
  correctIndex: number;
  explanation: string | null;
  source: string | null;
  reference: string | null;
  isGenerated: boolean;
  documentId: string | null;
  sourcePage: number | null;
}

/** Practice modes correct each answer at once; exams wait until submission. */
export function hasImmediateFeedback(mode: SessionMode): boolean {
  return mode !== 'EXAM';
}

/**
 * In practice, a question that was reached and left without an answer. One that
 * a test ended early never reached has no `answeredAt` either.
 */
export function isSkipped(
  question: Pick<SessionQuestion, 'selectedIndex' | 'answeredAt'>,
): boolean {
  return question.selectedIndex === null && question.answeredAt !== null;
}

export function toCorrection(question: SessionQuestion) {
  return {
    isCorrect: question.isCorrect,
    correctIndex: question.correctIndex,
    explanation: question.explanation,
    source: question.source,
    reference: question.reference,
    isGenerated: question.isGenerated,
    documentId: question.documentId,
    sourcePage: question.sourcePage,
  };
}

/**
 * The only place that builds what the client sees of a session. The answer key
 * is included once the question has been corrected, and never before.
 */
export function toSessionView(
  session: SessionRecord & { questions: SessionQuestion[] },
  bookmarkedIds: ReadonlySet<string>,
  reportedIds: ReadonlySet<string>,
) {
  const immediateFeedback = hasImmediateFeedback(session.mode);
  const rules = session.examRules as ExamRules | null;
  return {
    ...toSessionSummary(session),
    oppositionId: session.oppositionId,
    immediateFeedback,
    rules,
    risk:
      rules && session.status === 'COMPLETED'
        ? riskBalance(
            session.questions.map((question) => ({
              points: toNumber(question.pointsPerQuestion),
              isCorrect: question.isCorrect,
              confidence: question.confidence,
            })),
            rules,
          )
        : null,
    // Lets the client correct for a wrong device clock.
    serverTime: new Date(),
    questions: session.questions.map((question) => {
      const revealed =
        session.status === 'COMPLETED' ||
        (immediateFeedback && question.selectedIndex !== null);
      return {
        id: question.id,
        questionId: question.questionId,
        position: question.position,
        sectionPosition: question.sectionPosition,
        topicNumber: question.topicNumber,
        topicTitle: question.topicTitle,
        type: question.type,
        difficulty: question.difficulty,
        statement: question.statement,
        options: question.options,
        hideOptions: session.fromMemory && !needsOptions(question.statement),
        selectedIndex: question.selectedIndex,
        confidence: question.confidence,
        mistakeReason: question.mistakeReason,
        seenBefore: question.seenBefore,
        leftBlank: immediateFeedback
          ? isSkipped(question)
          : revealed && question.selectedIndex === null,
        bookmarked:
          question.questionId !== null &&
          bookmarkedIds.has(question.questionId),
        reported:
          question.questionId !== null && reportedIds.has(question.questionId),
        correction: revealed ? toCorrection(question) : null,
      };
    }),
  };
}

export type SessionView = ReturnType<typeof toSessionView>;

export function toSessionSummary(session: SessionRecord) {
  const rules = session.examRules as ExamRules | null;
  return {
    id: session.id,
    mode: session.mode,
    status: session.status,
    title: session.title,
    totalQuestions: session.totalQuestions,
    correctCount: session.correctCount,
    wrongCount: session.wrongCount,
    blankCount: session.blankCount,
    score: session.score === null ? null : toNumber(session.score),
    maxScore: rules?.maxScore ?? null,
    passed: session.passed,
    startedAt: session.startedAt,
    deadlineAt: session.deadlineAt,
    finishedAt: session.finishedAt,
  };
}

export type SessionSummary = ReturnType<typeof toSessionSummary>;
