import {
  chooseCards,
  listCards,
  planCards,
  summarizeCards,
  type CardAnswer,
  type CardContext,
  type CardData,
  type CardPlan,
  type CardStudy,
} from '../cards/cards.js';
import { AppError } from '../common/app-error.js';
import { decode, statement, type LocalDatabase } from './database.js';
import type { LocalProgress, LocalSettings } from './local-progress.js';

/** The same as `CardsService`. */
export class LocalCards {
  constructor(
    private readonly db: LocalDatabase,
    private readonly progress: LocalProgress,
    private readonly settings: LocalSettings,
  ) {}

  async summary(oppositionId: string) {
    return summarizeCards(await this.study(oppositionId), this.context());
  }

  async list(oppositionId: string) {
    return listCards(await this.study(oppositionId), this.context());
  }

  async choose(
    oppositionId: string,
    wanted: { topicId: string | null; limit: number | null },
  ) {
    return chooseCards(await this.study(oppositionId), this.context(), wanted);
  }

  async plan(oppositionId: string): Promise<CardPlan> {
    return planCards(await this.study(oppositionId), this.context());
  }

  async answer(id: string, known: boolean): Promise<void> {
    await this.find(id);
    await this.db.write([
      statement(
        'INSERT OR IGNORE INTO cardAnswer (cardId, answeredAt, known) VALUES (?, ?, ?)',
        id,
        new Date(),
        known,
      ),
    ]);
  }

  async report(id: string, note: string | null): Promise<void> {
    await this.find(id);
    await this.db.write([
      statement(
        `INSERT OR REPLACE INTO cardReport (cardId, note, reportedAt, resolvedAt)
         VALUES (?, ?, ?, NULL)`,
        id,
        note,
        new Date(),
      ),
    ]);
  }

  async withdrawReport(id: string): Promise<void> {
    await this.db.write([
      statement(
        `UPDATE cardReport SET resolvedAt = ?
         WHERE cardId = ? AND resolvedAt IS NULL`,
        new Date(),
        id,
      ),
    ]);
  }

  private async find(id: string): Promise<void> {
    const [card] = await this.db.run('SELECT id FROM card WHERE id = ?', [id]);
    if (!card) throw AppError.notFound('La tarjeta');
  }

  private context(): CardContext {
    return { now: new Date(), ...this.settings };
  }

  private async study(oppositionId: string): Promise<CardStudy> {
    const cards = await this.db.run(
      `SELECT c.id, c.topicId, t.number AS topicNumber, t.title AS topicTitle,
              c.front, c.back, c.source,
              EXISTS (SELECT 1 FROM cardReport r
                WHERE r.cardId = c.id AND r.resolvedAt IS NULL) AS reported
       FROM card c JOIN topic t ON t.id = c.topicId
       WHERE c.oppositionId = ? ORDER BY t.number, c.externalId`,
      [oppositionId],
    );
    const answers = await this.db.run(
      `SELECT a.* FROM cardAnswer a JOIN card c ON c.id = a.cardId
       WHERE c.oppositionId = ? ORDER BY a.answeredAt`,
      [oppositionId],
    );
    const exam = await this.progress.examDate(oppositionId);
    return {
      cards: cards.map((row) => decode<CardData>(row, { reported: 'boolean' })),
      answers: answers.map((row) =>
        decode<CardAnswer>(row, { answeredAt: 'date', known: 'boolean' }),
      ),
      examOn: exam?.examOn ?? null,
    };
  }
}
