import { IsBoolean, IsEnum, IsISO8601, Matches } from 'class-validator';
import { PageQuery } from '../common/pagination.js';

export enum QuestionFilter {
  DUE = 'DUE',
  FAILED = 'FAILED',
  CONSOLIDATED = 'CONSOLIDATED',
  BOOKMARKED = 'BOOKMARKED',
}

export class ListMyQuestionsQuery extends PageQuery {
  @IsEnum(QuestionFilter)
  filter: QuestionFilter;
}

export class SaveExamDateDto {
  /** Calendar day, as YYYY-MM-DD. */
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  examOn: string;

  @IsBoolean()
  isEstimated: boolean;
}
