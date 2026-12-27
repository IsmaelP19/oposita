import { AppError } from '../common/app-error.js';
import {
  toNumber,
  type Difficulty,
  type Numeric,
  type QuestionType,
} from '../common/domain.js';
import { presentOptions, shuffle } from '../common/shuffle.js';
import { type Candidate, drawByTopic, drawCases } from './draw.js';
import type { ExamRules } from './session-view.js';

export interface Pick {
  id: string;
  section: number;
  points: number;
}

export interface PickedExam {
  rules: ExamRules;
  picked: Pick[];
}

export interface ExamCandidate extends Candidate {
  type: QuestionType;
  topicNumber: number;
}

const isTheoretical = ({ type }: ExamCandidate) => type === 'THEORETICAL';

/** Questions of a practice test, or an error if there are none. */
export function practicePicks(ids: readonly string[]): Pick[] {
  if (ids.length === 0) {
    throw AppError.conflict(
      'NO_QUESTIONS',
      'No hay preguntas que cumplan esos criterios.',
    );
  }
  return ids.map((id) => ({ id, section: 0, points: 1 }));
}

/** `candidates` come in syllabus order. */
export function drawPractice(
  candidates: readonly string[],
  count: number | undefined,
  randomOrder: boolean,
): string[] {
  // Draw at random even in syllabus order, or the first ones always win.
  const drawn = shuffle(candidates).slice(0, count);
  if (randomOrder) return drawn;
  const chosen = new Set(drawn);
  return candidates.filter((id) => chosen.has(id));
}

/** One question per topic, in syllabus order, to see where to start. */
export function drawInitial(pool: readonly ExamCandidate[]): string[] {
  const withTheory = new Set(
    pool.filter(isTheoretical).map(({ topicId }) => topicId),
  );
  const eligible = pool.filter(
    (question) => isTheoretical(question) || !withTheory.has(question.topicId),
  );
  const topicCount = new Set(pool.map(({ topicId }) => topicId)).size;
  return drawByTopic(eligible, topicCount)
    .sort((a, b) => a.topicNumber - b.topicNumber)
    .map(({ id }) => id);
}

export interface ExamFormat {
  name: string;
  maxScore: Numeric;
  passScore: Numeric;
  penaltyNumerator: number;
  penaltyDenominator: number;
  durationMinutes: number | null;
  /** In order. */
  sections: {
    name: string;
    questionType: QuestionType;
    questionCount: number;
    pointsPerQuestion: Numeric;
  }[];
}

/**
 * Theory is shared among all the topics and practice comes in blocks from the
 * same case. It is a way to train: a real exam may leave topics out.
 */
export function drawExam(
  format: ExamFormat,
  candidates: readonly ExamCandidate[],
): PickedExam {
  let remaining = [...candidates];
  const picked: Pick[] = [];
  const missing: string[] = [];
  for (const [position, section] of format.sections.entries()) {
    const draw = section.questionType === 'PRACTICAL' ? drawCases : drawByTopic;
    const drawn = draw(
      remaining.filter(({ type }) => type === section.questionType),
      section.questionCount,
    );
    if (drawn.length < section.questionCount) {
      missing.push(
        `${section.name}: ${drawn.length} de ${section.questionCount}`,
      );
    }
    remaining = remaining.filter((question) => !drawn.includes(question));
    const points = toNumber(section.pointsPerQuestion);
    picked.push(...drawn.map(({ id }) => ({ id, section: position, points })));
  }
  // A shorter exam would give a mark that cannot be compared with others.
  if (missing.length > 0) {
    throw AppError.conflict(
      'NOT_ENOUGH_QUESTIONS',
      `El banco no tiene preguntas suficientes para este simulacro (${missing.join('; ')}).`,
      missing,
    );
  }
  return {
    rules: {
      configurationName: format.name,
      maxScore: toNumber(format.maxScore),
      passScore: toNumber(format.passScore),
      penaltyNumerator: format.penaltyNumerator,
      penaltyDenominator: format.penaltyDenominator,
      durationMinutes: format.durationMinutes,
      sections: format.sections.map(({ name, questionCount }) => ({
        name,
        questionCount,
      })),
    },
    picked,
  };
}

export interface BankQuestion {
  id: string;
  version: number;
  topicId: string;
  topic: { number: number; title: string };
  type: QuestionType;
  difficulty: Difficulty;
  statement: string;
  options: readonly { text: string; isCorrect: boolean }[];
  shuffleOptions: boolean;
  explanation: string | null;
  source: string | null;
  reference: string | null;
  isGenerated: boolean;
  documentId: string | null;
  sourcePage: number | null;
}

/** Freezes the questions as they will be shown in a test. */
export function takeSnapshot(
  picked: readonly Pick[],
  questions: readonly BankQuestion[],
  seen: { has(id: string): boolean },
) {
  const byId = new Map(questions.map((question) => [question.id, question]));
  return picked.flatMap(({ id, section, points }) => {
    const question = byId.get(id);
    // Deleted between the draw and this query.
    if (!question) return [];
    return [
      {
        questionId: question.id,
        questionVersion: question.version,
        sectionPosition: section,
        topicId: question.topicId,
        topicNumber: question.topic.number,
        topicTitle: question.topic.title,
        type: question.type,
        difficulty: question.difficulty,
        statement: question.statement,
        explanation: question.explanation,
        source: question.source,
        reference: question.reference,
        isGenerated: question.isGenerated,
        documentId: question.documentId,
        sourcePage: question.sourcePage,
        seenBefore: seen.has(question.id),
        pointsPerQuestion: points,
        ...presentOptions(question.options, question.shuffleOptions),
      },
    ];
  });
}

export type QuestionSnapshot = ReturnType<typeof takeSnapshot>[number];
