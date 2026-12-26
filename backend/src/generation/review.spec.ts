import type { GeneratedQuestionDto } from './generation.dto.js';
import { quoteReference, reviewQuestions } from './review.js';

const TEXT =
  '<!-- page 7 -->\n\nToda notificación deberá ser cursada dentro del plazo de diez días.';

const question = (
  changes: Partial<GeneratedQuestionDto> = {},
): GeneratedQuestionDto => ({
  statement: '¿En qué plazo se cursa una notificación?',
  options: ['Diez días', 'Quince días', 'Un mes'],
  correctIndex: 0,
  explanation: 'Lo fija la ley.',
  quote: 'deberá ser cursada dentro del plazo de diez días',
  difficulty: 'EASY',
  validOptions: [0],
  ...changes,
});

const review = (...questions: GeneratedQuestionDto[]) =>
  reviewQuestions(questions, {
    text: TEXT,
    optionsPerQuestion: 3,
    existingStatements: ['¿Qué es un recurso?'],
  });

it('accepts a good question and says where the quote is', () => {
  const { accepted, discarded } = review(question());
  expect(accepted).toMatchObject([{ page: 7 }]);
  expect(discarded).toEqual({});
});

it.each([
  [
    'an invented quote',
    { quote: 'dentro del plazo de veinte días' },
    'QUOTE_NOT_FOUND',
  ],
  ['a different second answer', { validOptions: [1] }, 'SECOND_PASS'],
  ['two valid options', { validOptions: [0, 2] }, 'SECOND_PASS'],
  ['no valid option', { validOptions: [] }, 'SECOND_PASS'],
  ['too few options', { options: ['Diez días', 'Un mes'] }, 'FORMAT'],
  ['an answer that does not exist', { correctIndex: 3 }, 'FORMAT'],
  [
    'repeated options',
    { options: ['Diez días', 'diez días', 'Un mes'] },
    'FORMAT',
  ],
  [
    'options about other options',
    { options: ['Diez días', 'Un mes', 'Todas las anteriores'] },
    'FORMAT',
  ],
  [
    'a right answer much longer than the rest',
    {
      options: [
        'Diez días desde que se dicta el acto que se notifica',
        'Quince días',
        'Un mes',
      ],
    },
    'LENGTH',
  ],
  [
    'a question already in the bank',
    { statement: 'Qué es un recurso' },
    'DUPLICATE',
  ],
])('discards %s', (_name, changes, reason) => {
  expect(review(question(changes))).toEqual({
    accepted: [],
    discarded: { [reason]: 1 },
  });
});

it('accepts short options of different lengths', () => {
  const { accepted } = review(
    question({ options: ['Diez días naturales', 'Un mes', 'Un año'] }),
  );
  expect(accepted).toHaveLength(1);
});

it('discards a question repeated in the same answer', () => {
  const { accepted, discarded } = review(question(), question());
  expect(accepted).toHaveLength(1);
  expect(discarded).toEqual({ DUPLICATE: 1 });
});

it('cuts a quote that would not fit', () => {
  expect(quoteReference('a '.repeat(900)).length).toBeLessThanOrEqual(1000);
});
