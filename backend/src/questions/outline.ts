import type { QuestionType } from '../generated/prisma/enums.js';
import { normalizeStatement } from './content-hash.js';

export interface TaggedQuestion {
  type: QuestionType;
  tags: readonly string[];
}

export interface TopicCoverage {
  theoretical: number;
  practical: number;
  /** Points of the topic, with the active questions tagged with each one. */
  points: { name: string; questionCount: number }[];
  /** Questions whose tags match no point: a point without questions may be covered by one of them. */
  unclassified: number;
}

/**
 * Points of a topic, taken from its description: "DAS, NAS y SAN." gives three.
 * A heading before a colon is not a point.
 */
export function outlinePoints(description: string | null): string[] {
  if (!description) return [];
  const names = description
    .replace(/^[^:]*:\s*/, '')
    .replace(/\.\s*$/, '')
    .split(/\s*[,;]\s*|\s+(?:y|e)\s+/)
    .map((name) => name.replace(/^(?:y|nociones de|conceptos de)\s+/, ''))
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => name[0].toUpperCase() + name.slice(1));
  return [...new Set(names)];
}

/** A question covers a point when one of its tags is the point, ignoring case and accents. */
export function topicCoverage(
  description: string | null,
  questions: readonly TaggedQuestion[],
): TopicCoverage {
  const points = outlinePoints(description).map((name) => ({
    name,
    key: normalizeStatement(name),
    questionCount: 0,
  }));
  let unclassified = 0;
  let theoretical = 0;
  for (const question of questions) {
    if (question.type === 'THEORETICAL') theoretical += 1;
    const tags = new Set(question.tags.map(normalizeStatement));
    const covered = points.filter((point) => tags.has(point.key));
    for (const point of covered) point.questionCount += 1;
    if (covered.length === 0) unclassified += 1;
  }
  return {
    theoretical,
    practical: questions.length - theoretical,
    points: points.map(({ name, questionCount }) => ({ name, questionCount })),
    unclassified,
  };
}
