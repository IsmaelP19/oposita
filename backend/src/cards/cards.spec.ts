import { chooseCards, summarizeCards, type CardStudy } from './cards.js';

const card = (n: number, topicId = 'a') => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  topicId,
  topicNumber: 1,
  topicTitle: 'T',
  front: `¿${n}?`,
  back: String(n),
  source: null,
  reported: false,
});
const at = (day: string) => ({
  now: new Date(`${day}T10:00:00Z`),
  timeZone: 'Europe/Madrid',
  consolidationStreak: 3,
});
const answer = (n: number, day: string, known = true) => ({
  cardId: card(n).id,
  answeredAt: new Date(`${day}T09:00:00Z`),
  known,
});

describe('cards', () => {
  it('come back after 1, 3 and 7 days, and start again if not known', () => {
    const study: CardStudy = {
      cards: [card(1)],
      answers: [
        answer(1, '2027-01-01'),
        answer(1, '2027-01-02'),
        answer(1, '2027-01-05'),
      ],
      examOn: null,
    };
    const due = (day: string) => summarizeCards(study, at(day)).due;
    expect([due('2027-01-11'), due('2027-01-12')]).toEqual([0, 1]);
    expect(summarizeCards(study, at('2027-01-06')).topics).toMatchObject([
      { consolidatedCount: 1 },
    ]);
    const missed = answer(1, '2027-01-12', false);
    study.answers = [...study.answers, missed];
    expect(due('2027-01-12')).toBe(1);
  });

  it('leave none for after the exam', () => {
    const study: CardStudy = {
      cards: [card(1)],
      answers: ['01', '02', '05', '12'].map((d) => answer(1, `2027-01-${d}`)),
      examOn: new Date('2027-01-24'),
    };
    // Without an exam it would be the 28th.
    expect(summarizeCards(study, at('2027-01-23')).due).toBe(1);
  });

  it('start only a few each day, but as many as asked for', () => {
    const cards = Array.from({ length: 30 }, (_, n) =>
      card(n, n < 5 ? 'a' : 'b'),
    );
    const today = '2027-01-10';
    const study: CardStudy = {
      cards,
      answers: [
        answer(20, '2027-01-08'),
        answer(21, '2027-01-08'),
        answer(21, '2027-01-09'),
        answer(0, today),
        answer(1, today),
      ],
      examOn: null,
    };
    expect(summarizeCards(study, at(today))).toMatchObject({
      total: 30,
      due: 1,
      fresh: 8,
      doneToday: 2,
    });
    const ids = (options: Parameters<typeof chooseCards>[2]) =>
      chooseCards(study, at(today), options).map(({ id }) => id);
    expect(ids({})).toHaveLength(9);
    expect(ids({})).toContain(card(20).id);
    expect(ids({ limit: 1 })).toEqual([card(20).id]);
    // New ones before those that are not due yet.
    expect(ids({ topicId: 'a', limit: 3 }).toSorted()).toEqual(
      [2, 3, 4].map((n) => card(n).id),
    );
    expect(ids({ topicId: 'a', limit: 10 })).toHaveLength(5);
  });
});
