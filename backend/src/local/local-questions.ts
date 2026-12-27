import { AppError } from '../common/app-error.js';
import { decode, statement, type LocalDatabase } from './database.js';

export interface QuestionSearch {
  oppositionId: string;
  topicId: string | null;
  type: string | null;
  difficulty: string | null;
  search: string;
  reported: boolean;
  page: number;
  pageSize: number;
}

/** Reads the bank, which only changes on the Mac, and notes what is wrong. */
export class LocalQuestions {
  constructor(private readonly db: LocalDatabase) {}

  /**
   * The same list that administrators have on the server, but the search does
   * not mind accents and also looks inside the tags.
   */
  async list(query: QuestionSearch) {
    const { page, pageSize } = query;
    const rows = await this.db.run(
      `SELECT q.id, q.statement, q.externalId, q.tags
       FROM question q JOIN topic t ON t.id = q.topicId
       WHERE q.oppositionId = ?1 AND (?2 IS NULL OR q.topicId = ?2)
         AND (?3 IS NULL OR q.type = ?3) AND (?4 IS NULL OR q.difficulty = ?4)
         AND (?5 = 0 OR EXISTS (SELECT 1 FROM questionReport r
              WHERE r.questionId = q.id AND r.resolvedAt IS NULL))
       ORDER BY t.number, q.externalId`,
      [
        query.oppositionId,
        query.topicId,
        query.type,
        query.difficulty,
        query.reported ? 1 : 0,
      ],
    );
    const wanted = simplify(query.search);
    const found = rows.filter((row) =>
      [row['statement'], row['externalId'], row['tags']].some((text) =>
        simplify(String(text)).includes(wanted),
      ),
    );
    const ids = found
      .slice((page - 1) * pageSize, page * pageSize)
      .map((row) => row['id']);
    const items = await this.db.run(
      `SELECT q.*, t.number AS topicNumber, t.title AS topicTitle,
              r.note, r.reportedAt
       FROM question q JOIN topic t ON t.id = q.topicId
       LEFT JOIN questionReport r
         ON r.questionId = q.id AND r.resolvedAt IS NULL
       WHERE q.id IN (${ids.map(() => '?').join(', ')})
       ORDER BY t.number, q.externalId`,
      ids,
    );
    return {
      items: items.map(
        ({ topicNumber, topicTitle, note, reportedAt, ...question }) => ({
          ...decode<object>(question, {
            options: 'json',
            tags: 'json',
            shuffleOptions: 'boolean',
            isActive: 'boolean',
            isGenerated: 'boolean',
          }),
          topic: {
            id: question['topicId'],
            number: topicNumber,
            title: topicTitle,
          },
          reports: reportedAt ? [{ note, reportedAt }] : [],
        }),
      ),
      total: found.length,
      page,
      pageSize,
    };
  }

  async report(questionId: string, note: string | null): Promise<void> {
    const [question] = await this.db.run(
      'SELECT id FROM question WHERE id = ?',
      [questionId],
    );
    if (!question) throw AppError.notFound('La pregunta');
    await this.db.write([
      statement(
        `INSERT OR REPLACE INTO questionReport
           (questionId, note, reportedAt, resolvedAt)
         VALUES (?, ?, ?, NULL)`,
        questionId,
        note,
        new Date(),
      ),
    ]);
  }

  async withdrawReport(questionId: string): Promise<void> {
    await this.db.write([
      statement(
        `UPDATE questionReport SET resolvedAt = ?
         WHERE questionId = ? AND resolvedAt IS NULL`,
        new Date(),
        questionId,
      ),
    ]);
  }
}

const simplify = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
