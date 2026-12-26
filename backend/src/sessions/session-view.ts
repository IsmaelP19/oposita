import type { Prisma, SessionMode } from '../generated/prisma/client.js';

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

export const SESSION_WITH_QUESTIONS = {
  questions: { orderBy: { position: 'asc' } },
} as const satisfies Prisma.TestSessionInclude;

export type SessionWithQuestions = Prisma.TestSessionGetPayload<{
  include: typeof SESSION_WITH_QUESTIONS;
}>;
type SessionQuestion = SessionWithQuestions['questions'][number];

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
  session: SessionWithQuestions,
  bookmarkedIds: ReadonlySet<string>,
) {
  const immediateFeedback = hasImmediateFeedback(session.mode);
  const rules = session.examRules as unknown as ExamRules | null;
  return {
    ...toSessionSummary(session),
    oppositionId: session.oppositionId,
    immediateFeedback,
    rules,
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
        selectedIndex: question.selectedIndex,
        seenBefore: question.seenBefore,
        leftBlank: immediateFeedback
          ? isSkipped(question)
          : revealed && question.selectedIndex === null,
        bookmarked:
          question.questionId !== null &&
          bookmarkedIds.has(question.questionId),
        correction: revealed ? toCorrection(question) : null,
      };
    }),
  };
}

export type SessionView = ReturnType<typeof toSessionView>;

export function toSessionSummary(
  session: Prisma.TestSessionGetPayload<object>,
) {
  const rules = session.examRules as unknown as ExamRules | null;
  return {
    id: session.id,
    mode: session.mode,
    status: session.status,
    title: session.title,
    totalQuestions: session.totalQuestions,
    correctCount: session.correctCount,
    wrongCount: session.wrongCount,
    blankCount: session.blankCount,
    score: session.score?.toNumber() ?? null,
    maxScore: rules?.maxScore ?? null,
    passed: session.passed,
    startedAt: session.startedAt,
    deadlineAt: session.deadlineAt,
    finishedAt: session.finishedAt,
  };
}

export type SessionSummary = ReturnType<typeof toSessionSummary>;
