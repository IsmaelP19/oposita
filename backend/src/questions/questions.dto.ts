import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { PageQuery } from '../common/pagination.js';
import { Trim, TrimToNull } from '../common/transforms.js';
import { Difficulty, QuestionType } from '../generated/prisma/enums.js';
import {
  EXTERNAL_ID_PATTERN,
  TEXT_LIMITS,
} from '../import/import-validation.js';
import { MAX_REPORT_NOTE } from './reports.js';

/** Of one request. Their ids fit easily in its body. */
const MAX_DELETED = 50_000;

const TrimEach = () =>
  Transform(({ value }: { value: unknown }) =>
    Array.isArray(value)
      ? value.map((item: unknown) =>
          typeof item === 'string' ? item.trim() : item,
        )
      : value,
  );

export class SaveQuestionDto {
  @IsUUID()
  topicId: string;

  /** Generated when omitted. */
  @IsOptional()
  @TrimToNull()
  @IsString()
  @Matches(EXTERNAL_ID_PATTERN)
  externalId?: string | null;

  @IsEnum(QuestionType)
  type: QuestionType;

  @IsEnum(Difficulty)
  difficulty: Difficulty;

  @Trim()
  @IsString()
  @Length(1, TEXT_LIMITS.statement)
  statement: string;

  @TrimEach()
  @IsArray()
  @IsString({ each: true })
  @Length(1, TEXT_LIMITS.option, { each: true })
  options: string[];

  @IsInt()
  @Min(0)
  correctOptionIndex: number;

  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(TEXT_LIMITS.explanation)
  explanation?: string | null;

  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(TEXT_LIMITS.source)
  source?: string | null;

  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(TEXT_LIMITS.reference)
  reference?: string | null;

  @TrimEach()
  @IsArray()
  @ArrayMaxSize(TEXT_LIMITS.tags)
  @IsString({ each: true })
  @Length(1, TEXT_LIMITS.tag, { each: true })
  tags: string[];

  @IsBoolean()
  shuffleOptions: boolean;

  @IsBoolean()
  isActive: boolean;
}

export class ReportQuestionDto {
  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(MAX_REPORT_NOTE)
  note?: string | null;
}

export class DeleteQuestionsDto {
  @IsUUID()
  oppositionId: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_DELETED)
  @IsUUID(undefined, { each: true })
  ids: string[];
}

export class ListQuestionsQuery extends PageQuery {
  @IsUUID()
  oppositionId: string;

  @IsOptional()
  @IsUUID()
  topicId?: string;

  /** Study material the questions were generated from. */
  @IsOptional()
  @IsUUID()
  documentId?: string;

  @IsOptional()
  @IsEnum(QuestionType)
  type?: QuestionType;

  @IsOptional()
  @IsEnum(Difficulty)
  difficulty?: Difficulty;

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
