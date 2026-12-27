import { findQuote } from '../documents/markdown.js';
import { TEXT_LIMITS } from '../import/import-validation.js';
import { contentHash, normalizeOption } from '../questions/content-hash.js';
import { normalizeStatement } from '../questions/normalize.js';
import type { GeneratedQuestionDto } from './generation.dto.js';

export const DISCARD_REASONS = [
  'FORMAT',
  'QUOTE_NOT_FOUND',
  'SECOND_PASS',
  'LENGTH',
  'DUPLICATE',
] as const;
export type DiscardReason = (typeof DISCARD_REASONS)[number];

export interface AcceptedQuestion {
  question: GeneratedQuestionDto;
  hash: string;
  page: number | null;
}

export interface Review {
  accepted: AcceptedQuestion[];
  discarded: Partial<Record<DiscardReason, number>>;
}

export interface ReviewContext {
  /** Text the questions were written from. */
  text: string;
  optionsPerQuestion: number;
  existingStatements: readonly string[];
}

/** An option that depends on the others breaks when they are shuffled. */
const REFERS_TO_OTHERS =
  /\b(todas|ninguna|ambas) (de )?(las|los)?\s*(anteriores|respuestas|opciones)|\b[abcd]\)? y (la )?[abcd]\)?\s+(son|es)\b/i;

/** Short options may differ a lot in proportion without giving anything away. */
const LENGTH_RATIO = 1.5;
const LENGTH_MARGIN = 20;

/** A right answer much longer than the rest is guessed without knowing it. */
function lengthGivesItAway(options: readonly string[], correctIndex: number) {
  const right = options[correctIndex].length;
  const longestWrong = Math.max(
    ...options
      .filter((_, index) => index !== correctIndex)
      .map((o) => o.length),
  );
  return (
    right > longestWrong * LENGTH_RATIO && right - longestWrong > LENGTH_MARGIN
  );
}

/**
 * Decides which generated questions enter the bank. The model proposes; these
 * rules do not trust it.
 */
export function reviewQuestions(
  questions: readonly GeneratedQuestionDto[],
  context: ReviewContext,
): Review {
  const seen = new Set(context.existingStatements.map(normalizeStatement));
  const review: Review = { accepted: [], discarded: {} };
  for (const question of questions) {
    const reason = reject(question, context, seen);
    if (reason) {
      review.discarded[reason] = (review.discarded[reason] ?? 0) + 1;
      continue;
    }
    seen.add(normalizeStatement(question.statement));
    review.accepted.push({
      question,
      hash: contentHash(question.statement, question.options),
      page: findQuote(context.text, question.quote)!.page,
    });
  }
  return review;
}

function reject(
  question: GeneratedQuestionDto,
  context: ReviewContext,
  seen: ReadonlySet<string>,
): DiscardReason | null {
  const { statement, options, correctIndex, explanation, quote } = question;
  const wellFormed =
    statement.length > 0 &&
    statement.length <= TEXT_LIMITS.statement &&
    explanation.length <= TEXT_LIMITS.explanation &&
    options.length === context.optionsPerQuestion &&
    correctIndex < options.length &&
    options.every(
      (option) =>
        option.length > 0 &&
        option.length <= TEXT_LIMITS.option &&
        !REFERS_TO_OTHERS.test(option),
    ) &&
    new Set(options.map((o) => normalizeOption(o).toLowerCase())).size ===
      options.length;
  if (!wellFormed) return 'FORMAT';
  if (!findQuote(context.text, quote)) return 'QUOTE_NOT_FOUND';
  const { validOptions } = question;
  if (validOptions.length !== 1 || validOptions[0] !== correctIndex) {
    return 'SECOND_PASS';
  }
  if (lengthGivesItAway(options, correctIndex)) return 'LENGTH';
  return seen.has(normalizeStatement(statement)) ? 'DUPLICATE' : null;
}

/** The quote shown with the explanation, cut if it is too long to store. */
export function quoteReference(quote: string): string {
  const text = quote.replace(/\s+/g, ' ').trim();
  const limit = TEXT_LIMITS.reference - 2;
  return `«${text.length > limit ? `${text.slice(0, limit - 1)}…` : text}»`;
}

export function sourceLabel(fileName: string, page: number | null): string {
  return page === null ? fileName : `${fileName}, página ${page}`;
}
