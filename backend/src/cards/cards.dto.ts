import { Type } from 'class-transformer';
import {
  Allow,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PageQuery } from '../common/pagination.js';
import { Trim, TrimToNull } from '../common/transforms.js';
import { EXTERNAL_ID_PATTERN } from '../import/import-validation.js';
import { CARD_LIMITS } from './card-import.js';
import { MAX_CARDS_AT_ONCE } from './cards.js';

export class StudyCardsQuery {
  @IsOptional()
  @IsUUID()
  topicId?: string;

  /** Those of today if it is not given. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_CARDS_AT_ONCE)
  limit?: number;
}

export class AnswerCardDto {
  @IsBoolean()
  known: boolean;
}

export class SaveCardDto {
  @IsUUID()
  topicId: string;

  /** Generated when omitted. */
  @IsOptional()
  @TrimToNull()
  @IsString()
  @Matches(EXTERNAL_ID_PATTERN)
  externalId?: string | null;

  @Trim()
  @IsString()
  @Length(1, CARD_LIMITS.front)
  front: string;

  @Trim()
  @IsString()
  @Length(1, CARD_LIMITS.back)
  back: string;

  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(CARD_LIMITS.source)
  source?: string | null;
}

export class ListCardsQuery extends PageQuery {
  @IsUUID()
  oppositionId: string;

  @IsOptional()
  @IsUUID()
  topicId?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(200)
  search?: string;

  /** Only those with a report to review. */
  @IsOptional()
  @IsIn(['true'])
  reported?: 'true';
}

export class ImportCardsDto {
  @IsUUID()
  oppositionId: string;

  /** Raw file content. Checked by readCardFile, which explains errors. */
  @Allow()
  file: unknown;

  /** Only says what it would do. */
  @IsBoolean()
  preview: boolean;
}
