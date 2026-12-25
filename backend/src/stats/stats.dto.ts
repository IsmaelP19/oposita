import { IsEnum } from 'class-validator';
import { PageQuery } from '../common/pagination.js';

export enum QuestionFilter {
  FAILED = 'FAILED',
  CONSOLIDATED = 'CONSOLIDATED',
  BOOKMARKED = 'BOOKMARKED',
}

export class ListMyQuestionsQuery extends PageQuery {
  @IsEnum(QuestionFilter)
  filter: QuestionFilter;
}
