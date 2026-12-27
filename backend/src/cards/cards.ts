import { calendarDay } from '../common/calendar.js';
import { shuffle } from '../common/shuffle.js';
import { recordAnswer, type QuestionProgress } from '../progress/progress.js';

/*
 * Cards with one fact each. They follow the same review days as the questions,
 * but apart: whoever studies marks them, so they say nothing about the exam.
 * Shared by the server and the app of the iPhone.
 */

/** So that the reviews of the next days stay short. */
export const NEW_CARDS_A_DAY = 10;
export const MAX_CARDS_AT_ONCE = 50;

export interface CardData {
  id: string;
  topicId: string;
  topicNumber: number;
  topicTitle: string;
  front: string;
  back: string;
  source: string | null;
  /** The user has said that it is wrong, and it is still to be reviewed. */
  reported: boolean;
}

export interface CardAnswer {
  cardId: string;
  answeredAt: Date;
  known: boolean;
}

/** Cards in the order of the syllabus, and answers in the order given. */
export interface CardStudy {
  cards: readonly CardData[];
  answers: readonly CardAnswer[];
  examOn: Date | null;
}

export interface CardContext {
  now: Date;
  timeZone: string;
  consolidationStreak: number;
}

export interface CardPlan {
  total: number;
  /** To review today, counting those not known today. */
  due: number;
  /** Never seen, of the few that start each day. */
  fresh: number;
  doneToday: number;
}

interface StudiedCard {
  card: CardData;
  review: QuestionProgress | undefined;
  isDue: boolean;
}

/** What there is to do today, and how each topic is going. */
export function summarizeCards(study: CardStudy, context: CardContext) {
  const { cards, plan } = studied(study, context);
  const topics = new Map<string, ReturnType<typeof emptyTopic>>();
  for (const { card, review, isDue } of cards) {
    const topic = topics.get(card.topicId) ?? emptyTopic(card);
    topic.total++;
    if (isDue) topic.due++;
    if (!review) topic.newCount++;
    if (review?.status === 'CONSOLIDATED') topic.consolidatedCount++;
    topics.set(card.topicId, topic);
  }
  return { ...plan, topics: [...topics.values()] };
}

export function planCards(study: CardStudy, context: CardContext): CardPlan {
  return studied(study, context).plan;
}

/** Every card, in the order of the syllabus. */
export function listCards(study: CardStudy, context: CardContext) {
  return studied(study, context).cards.map(({ card, review, isDue }) => ({
    ...card,
    state: !review
      ? ('NEW' as const)
      : isDue
        ? ('DUE' as const)
        : review.status === 'CONSOLIDATED'
          ? ('CONSOLIDATED' as const)
          : ('LEARNING' as const),
  }));
}

/**
 * The cards of today or, with `limit`, as many as asked for: first those due,
 * then new ones, and then those that are due the soonest.
 */
export function chooseCards(
  study: CardStudy,
  context: CardContext,
  { topicId, limit }: { topicId?: string | null; limit?: number | null },
) {
  const { cards, plan } = studied(study, context);
  const wanted = cards.filter(
    ({ card }) => !topicId || card.topicId === topicId,
  );
  const due = wanted.filter(({ isDue }) => isDue);
  const fresh = wanted.filter(({ review }) => !review);
  const early = wanted
    .filter(({ review, isDue }) => review && !isDue)
    .sort((a, b) => dueTime(a) - dueTime(b));
  const chosen = limit
    ? [
        ...due.sort((a, b) => dueTime(a) - dueTime(b)),
        ...fresh,
        ...early,
      ].slice(0, limit)
    : [...due, ...fresh.slice(0, plan.fresh)];
  // Always in the same order, the previous one would give the answer away.
  return shuffle(chosen).map(({ card: { topicId: _, ...card }, review }) => ({
    ...card,
    isNew: !review,
  }));
}

function studied(
  { cards, answers, examOn }: CardStudy,
  { now, timeZone, consolidationStreak }: CardContext,
): { cards: StudiedCard[]; plan: CardPlan } {
  const today = calendarDay(now, timeZone);
  const byCard = new Map<string, CardAnswer[]>();
  for (const answer of answers) {
    const list = byCard.get(answer.cardId);
    if (list) list.push(answer);
    else byCard.set(answer.cardId, [answer]);
  }
  const isToday = ({ answeredAt }: CardAnswer) =>
    calendarDay(answeredAt, timeZone).getTime() === today.getTime();

  let startedToday = 0;
  let doneToday = 0;
  const list = cards.map((card): StudiedCard => {
    const given = byCard.get(card.id) ?? [];
    let review: QuestionProgress | undefined;
    for (const { answeredAt, known } of given) {
      review = recordAnswer(
        review,
        card.id,
        known ? 'correct' : 'wrong',
        answeredAt,
        {
          today: calendarDay(answeredAt, timeZone),
          examOn,
          consolidationLevel: consolidationStreak,
        },
      );
    }
    if (given.length > 0 && isToday(given[0])) startedToday++;
    if (given.length > 0 && isToday(given[given.length - 1])) doneToday++;
    return { card, review, isDue: !!review?.dueOn && review.dueOn <= today };
  });
  const newCount = list.filter(({ review }) => !review).length;
  return {
    cards: list,
    plan: {
      total: list.length,
      due: list.filter(({ isDue }) => isDue).length,
      fresh: Math.min(newCount, Math.max(0, NEW_CARDS_A_DAY - startedToday)),
      doneToday,
    },
  };
}

const dueTime = ({ review }: StudiedCard) => review?.dueOn?.getTime() ?? 0;

const emptyTopic = ({ topicId, topicNumber, topicTitle }: CardData) => ({
  id: topicId,
  number: topicNumber,
  title: topicTitle,
  total: 0,
  due: 0,
  newCount: 0,
  consolidatedCount: 0,
});
